import Foundation
import PDFKit
import Vision

struct Document {
    var text:String
    var note:String
    var csv=false
    static let max=100_000
    static func open(_ url:URL,forceOCR:Bool=false)throws->Document {
        let scoped=url.startAccessingSecurityScopedResource()
        defer {if scoped{url.stopAccessingSecurityScopedResource()}}
        let kind=url.pathExtension.lowercased()
        guard ["pdf","xlsx","docx","txt","csv"].contains(kind) else {throw Problem("Use PDF, DOCX, XLSX, TXT or CSV. Convert older Word or Excel files locally first.")}
        let vals=try url.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey,.isUbiquitousItemKey,.isSymbolicLinkKey,.volumeIsLocalKey])
        guard vals.isUbiquitousItem != true, vals.volumeIsLocal != false,vals.isSymbolicLink != true else {throw Problem("Choose a regular file on a local disk outside iCloud.")}
        guard vals.isRegularFile==true,(vals.fileSize ?? Int.max)<=32_000_000 else {throw Problem("Use a local file under 32 MB.")}
        let data=try Data(contentsOf:url)
        var doc:Document
        switch kind {
        case "pdf":doc=try pdf(data,forceOCR)
        case "docx":doc=try word(OfficePackage(data))
        case "xlsx":doc=try workbook(OfficePackage(data))
        default:
            guard let txt=String(data:data,encoding:.utf8) else {throw Problem("Choose UTF-8 text or CSV.")}
            doc=Document(text:txt,note:kind=="csv" ? "CSV · Imported as plain text. Formulas are never evaluated." : "Plain text · UTF-8",csv:kind=="csv")
        }
        doc.text=doc.text.replacingOccurrences(of:"\r\n",with:"\n").replacingOccurrences(of:"\r",with:"\n").replacingOccurrences(of:"\u{000C}",with:"\n")
        if doc.text.first=="\u{feff}" {doc.text.removeFirst()}
        guard !doc.text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {throw Problem("No readable content found. Choose a different document or scan.")}
        guard doc.text.utf16.count<=max else {throw Problem("Extract exceeds 100,000 characters. Split the document locally.")}
        return doc
    }
    static func word(_ pkg:OfficePackage)throws->Document{
        let root=try pkg.xml("word/document.xml")
        guard let body=root.first("body") else {throw Problem("The document has no readable body.")}
        var lines=[String]()
        func words(_ e:Element)->String {
            switch e.name{
            case "del","moveFrom","drawing","pict","object","instrText":return ""
            case "t":return e.text
            case "tab":return "\t"
            case "br","cr":return "\n"
            default:return e.children.map(words).joined()
            }
        }
        func blocks(_ e:Element){
            switch e.name {
            case "p":lines.append(words(e))
            case "del","moveFrom","drawing","pict","object":break
            case "tr":
                let cells=e.children.filter{$0.name=="tc"}.map{ $0.all("p").map(words).joined(separator:" ") }
                lines.append(cells.joined(separator:"\t"))
            default: e.children.forEach(blocks)
            }
        }
        blocks(body)
        return Document(text:lines.joined(separator:"\n"),note:"Word · Main text and tables. Headers, notes, drawings, comments and tracked deletions are excluded.")
    }
    static func workbook(_ pkg:OfficePackage)throws->Document{
        let book=try pkg.xml("xl/workbook.xml")
        let relations=try pkg.xml("xl/_rels/workbook.xml.rels")
        var targets=[String:String]()
        for r in relations.all("Relationship") where r.attrs["TargetMode"] != "External" {
            if let id=r.attrs["Id"],let target=r.attrs["Target"], r.attrs["Type"]?.hasSuffix("/worksheet")==true {
                let path=target.hasPrefix("/") ? String(target.dropFirst()):"xl/"+target
                if path.hasPrefix("xl/worksheets/") && !path.contains(".."){targets[id]=path}
            }
        }
        let strings=try pkg.files["xl/sharedStrings.xml"] != nil ? pkg.xml("xl/sharedStrings.xml").all("si").map(\.richText) : []
        var percent=Set<Int>()
        if pkg.files["xl/styles.xml"] != nil {
            let styles=try pkg.xml("xl/styles.xml")
            var perc:Set<String>=["9","10"]
            for f in styles.all("numFmt") where f.attrs["formatCode"]?.contains("%")==true {if let id=f.attrs["numFmtId"]{perc.insert(id)}}
            for (i,xf) in (styles.first("cellXfs")?.children ?? []).enumerated() where perc.contains(xf.attrs["numFmtId"] ?? "") {percent.insert(i)}
        }
        var sheets=[String](), hidden=0, formulas=0, uncached=0, total=0
        var visited=Set<String>()
        for sheet in book.all("sheet"){
            if let state=sheet.attrs["state"],state != "visible" {hidden+=1;continue}
            guard let rid=sheet.attrs.first(where:{$0.key.hasSuffix(":id")})?.value,let file=targets[rid],visited.insert(file).inserted else {throw Problem("A sheet has an unsupported or missing link. Export the required range to CSV.")}
            let tree=try pkg.xml(file)
            var rows=[String](),hiddenCols=[ClosedRange<Int>]()
            for col in tree.all("col") where ["1","true"].contains(col.attrs["hidden"] ?? "") {
                guard let lo=Int(col.attrs["min"] ?? ""),let hi=Int(col.attrs["max"] ?? ""),lo>0,hi>=lo,hi<=16384,hiddenCols.count<512 else {throw Problem("Unsupported column range.")}
                hiddenCols.append(lo...hi);hidden+=1
            }
            for row in tree.all("row"){
                if ["1","true"].contains(row.attrs["hidden"] ?? "") {hidden+=1;continue}
                var values=[String](), prior=0
                for c in row.children where c.name=="c" {
                    let col=(c.attrs["r"] ?? "").utf8.prefix(4).prefix(while:{$0>=65 && $0<=90}).reduce(0){$0*26+Int($1)-64}
                    let index=col==0 ? prior+1:col
                    if hiddenCols.contains(where:{$0.contains(index)}){continue}
                    var v=c.first("v")?.text ?? ""
                    if c.first("f") != nil {formulas+=1;if v.isEmpty{uncached+=1;v="(formula omitted)"}}
                    switch c.attrs["t"] {
                    case "s":
                        guard let j=Int(v),strings.indices.contains(j) else {throw Problem("Invalid workbook text reference.")}
                        v=strings[j]
                    case "inlineStr": v=c.richText
                    case "b": v=v=="1" ? "True":"False"
                    case "e":v="(cell error)"
                    default:if percent.contains(Int(c.attrs["s"] ?? "0") ?? 0),let n=Decimal(string:v,locale:Locale(identifier:"en_US_POSIX")){v=NSDecimalNumber(decimal:n*100).stringValue+"%"}
                    }
                    if v.isEmpty{continue}
                    guard index>prior,index<=512 else {throw Problem("Choose a sheet with up to 512 columns or export a smaller range to CSV.")}
                    while values.count<index-1{values.append("")}
                    prior=index
                    let clean=v.replacingOccurrences(of:"\t",with:" ").replacingOccurrences(of:"\n",with:" ").replacingOccurrences(of:"\r",with:" ")
                    values.append(clean)
                    total+=clean.utf16.count+index
                    guard total<=2_000_000 else {throw Problem("Select a smaller range.")}
                }
                if !values.isEmpty{rows.append(values.joined(separator:"\t"))}
            }
            if !rows.isEmpty{sheets.append(rows.joined(separator:"\n"))}
            guard sheets.reduce(0,{$0+$1.utf16.count})<=max else {throw Problem("Split the workbook into smaller files.")}
        }
        var note="Excel · \(sheets.count) nonempty visible sheet(s). Raw values. Dates may be serials. Sheet names, images and notes excluded."
        if hidden>0 {note+=" Hidden content omitted."}
        if formulas>0 {note+=" Formula cells \(formulas), missing results \(uncached). Cached values can be stale."}
        return Document(text:sheets.joined(separator:"\n\n—— Worksheet break ——\n\n"),note:note)
    }
    static func pdf(_ data:Data,_ force:Bool)throws->Document {
        guard let pdf=PDFDocument(data:data), !pdf.isLocked,pdf.allowsCopying else {throw Problem("PDF is unreadable, locked or disallows copying. Use an authorized unlocked copy.")}
        guard pdf.pageCount>0,pdf.pageCount<=100 else {throw Problem("Use a PDF of 1–100 pages.")}
        var pages=[String](),ocr=0,blank=0,size=0
        for num in 0..<pdf.pageCount{
            try Task.checkCancellation()
            guard let page=pdf.page(at:num) else {throw Problem("A page could not be loaded.")}
            let raw=force ? "" : (page.string ?? "").trimmingCharacters(in:.whitespacesAndNewlines)
            var text=raw
            if force || raw.isEmpty {
                ocr+=1
                text=try autoreleasepool { try localOCR(page) }
            }
            if text.isEmpty{blank+=1}
            size+=text.utf16.count
            guard size<=max else {throw Problem("Split the PDF into smaller sections.")}
            pages.append(text)
        }
        return Document(text:pages.joined(separator:"\n\n"),note:"PDF · \(pdf.pageCount) pages, \(ocr) OCR, \(blank) unreadable or blank. Review reading order and digits. Mixed text and image pages may need full OCR.")
    }
}
