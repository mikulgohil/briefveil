import AppKit
import CoreText

enum Output:String,CaseIterable,Identifiable {
    case txt, pdf, docx, xlsx
    var id:String{rawValue}
    func data(_ text:String)throws->Data{
        guard !text.isEmpty,text.utf16.count<=220000 else {throw Problem("Choose a shorter non-empty document.")}
        switch self {
        case .txt: return Data(text.utf8)
        case .pdf: return try Self.makePDF(text)
        case .docx,.xlsx: return try office(text)
        }
    }
    private func office(_ text:String)throws->Data{
        let doc=self == .docx
        let path=doc ? "word/document.xml":"xl/workbook.xml"
        let format=doc ? "wordprocessingml.document":"spreadsheetml.sheet"
        let base="http://schemas.openxmlformats.org"
        let links=base+"/officeDocument/2006/relationships"
        let sheet=base+"/spreadsheetml/2006/main"
        let xml="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
        func escape(_ s:String)->String {
            s.replacingOccurrences(of:"&",with:"&amp;").replacingOccurrences(of:"<",with:"&lt;").replacingOccurrences(of:">",with:"&gt;")
        }
        func rel(_ body:String)->String{xml+"<Relationships xmlns=\"\(base)/package/2006/relationships\">\(body)</Relationships>"}
        var parts=["_rels/.rels":rel("<Relationship Id=\"rId1\" Type=\"\(links)/officeDocument\" Target=\"\(path)\"/>")]
        var ct="<Override PartName=\"/\(path)\" ContentType=\"application/vnd.openxmlformats-officedocument.\(format).main+xml\"/>"
        if doc {
            let paras=text.components(separatedBy:"\n").map{ line in
                let runs=line.components(separatedBy:"\t").map{"<w:t xml:space=\"preserve\">\(escape($0))</w:t>"}.joined(separator:"<w:tab/>")
                return "<w:p><w:r>\(runs)</w:r></w:p>"
            }.joined()
            parts[path]=xml+"<w:document xmlns:w=\"\(base)/wordprocessingml/2006/main\"><w:body>\(paras)<w:sectPr/></w:body></w:document>"
        } else {
            var names="",rels=""
            func column(_ number:Int)->String{
                var v=number,s=""
                while v>0 {v-=1;s=String(UnicodeScalar(65+v%26)!)+s;v/=26}
                return s
            }
            let sheets=text.components(separatedBy:"\n\n—— Worksheet break ——\n\n")
            guard sheets.count<=200 else{throw Problem("Too many worksheets. Export plain text instead.")}
            for (i,block) in sheets.enumerated(){
                let num=i+1, name="worksheets/sheet\(num).xml"
                names+="<sheet name=\"Review \(num)\" sheetId=\"\(num)\" r:id=\"rId\(num)\"/>"
                rels+="<Relationship Id=\"rId\(num)\" Type=\"\(links)/worksheet\" Target=\"\(name)\"/>"
                ct+="<Override PartName=\"/xl/\(name)\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>"
                var rows="",width=1
                for (rowIndex,line) in block.components(separatedBy:"\n").enumerated(){
                    let n=rowIndex+1
                    rows+="<row r=\"\(n)\">"
                    let cells=line.components(separatedBy:"\t")
                    guard cells.count<=512 else {throw Problem("Too many columns. Choose plain text.")}
                    width=max(width,cells.count)
                    for (j,cell) in cells.enumerated() where !cell.isEmpty{
                        guard cell.utf16.count<=32767 else {throw Problem("Cell is too long. Choose TXT or Word.")}
                        let clean=escape(cell).replacingOccurrences(of:"_(?=[xX][0-9A-Fa-f]{4}_)",with:"_x005F_",options:.regularExpression)
                        rows+="<c r=\"\(column(j+1))\(n)\" t=\"inlineStr\"><is><t xml:space=\"preserve\">\(clean)</t></is></c>"
                    }
                    rows+="</row>"
                }
                parts["xl/"+name]=xml+"<worksheet xmlns=\"\(sheet)\"><cols><col min=\"1\" max=\"\(width)\" width=\"36\" customWidth=\"1\"/></cols><sheetData>\(rows)</sheetData></worksheet>"
            }
            parts[path]=xml+"<workbook xmlns=\"\(sheet)\" xmlns:r=\"\(links)\"><sheets>\(names)</sheets></workbook>"
            parts["xl/_rels/workbook.xml.rels"]=rel(rels)
        }
        parts["[Content_Types].xml"]=xml+"<Types xmlns=\"\(base)/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>\(ct)</Types>"
        return OfficePackage.write(parts)
    }
    private static func makePDF(_ text:String)throws->Data {
        var page=CGRect(x:0,y:0,width:595,height:842)
        let result=NSMutableData()
        guard let sink=CGDataConsumer(data:result),let ctx=CGContext(consumer:sink,mediaBox:&page,nil) else {throw Problem("Unable to create a PDF.")}
        let para=NSMutableParagraphStyle()
        para.lineSpacing=4;para.paragraphSpacing=6;para.lineBreakMode = .byWordWrapping
        let a=NSAttributedString(string:text,attributes:[.font:NSFont.systemFont(ofSize:12),.paragraphStyle:para,.foregroundColor:NSColor.black])
        let setter=CTFramesetterCreateWithAttributedString(a)
        let bounds=CGPath(rect:page.insetBy(dx:46,dy:50),transform:nil)
        var offset=0
        while offset<a.length{
            let frame=CTFramesetterCreateFrame(setter,CFRange(location:offset,length:0),bounds,nil)
            let count=CTFrameGetVisibleStringRange(frame).length
            guard count>0 else {throw Problem("PDF pagination failed. Use plain text.")}
            ctx.beginPDFPage(nil);ctx.textMatrix = .identity;CTFrameDraw(frame,ctx);ctx.endPDFPage()
            offset+=count
        }
        ctx.closePDF()
        return result as Data
    }
}
