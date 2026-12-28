import Foundation
@main struct NativeChecks {
 static func main() async throws {
    let dir=URL(fileURLWithPath:CommandLine.arguments[1])
    let js=URL(fileURLWithPath:"src/mask.js")
    func check(_ ok:Bool,_ label:String)throws {
        if !ok {throw Problem("FAILED "+label)}
        print("PASS",label)
    }
    var failures=0
    for name in ["finance.docx","finance.xlsx","finance.pdf","scan.pdf"] {
        do {
            let d=try Document.open(dir.appendingPathComponent(name))
            print(name,d.note)
            let r=try Review(d,custom:[],engine:js)
            let masked=r.content.masked
            if name=="finance.xlsx"{
                try check(r.change(from:"[NUMBER_01]",to:"[NUMBER_02]")=="Increase · 50.00%","local percentage change")
                try check(d.text.contains("50%") && d.text.contains("1800") && d.text.contains("sara@example.com") && !d.text.contains("Canary") && !d.text.contains("=B2"),"hidden content, formulas, rates and sheets")
            } else if name=="scan.pdf"{
                try check(d.text.contains("850"),"Vision OCR digits")
            } else {
                try check(d.text.contains("3.2 billion") && d.text.contains("28%") && !d.text.contains("Canary"),"body extraction")
                if name=="finance.docx" {try check(d.text.contains("14.3 million"),"Word table")}
            }
            try check(!masked.contains("Juniper") && !masked.contains("Sara Example") && !masked.contains("sara@example") && !masked.contains("1800") && !masked.contains("3.2 billion") && !masked.contains("850"),"source fields masked")
            try check(try r.restore(masked)==d.text,"reversible values")
            try check((try? r.restore(masked+" [ORG_95]"))==nil,"forged field withheld")
            if name != "scan.pdf"{
                let kind=Output(rawValue:URL(fileURLWithPath:name).pathExtension)!
                let url=dir.appendingPathComponent("clean-"+name)
                try kind.data(masked).write(to:url)
                let readback=try Document.open(url)
                try check(readback.text.contains("_01") && !readback.text.contains("Sara") && !readback.text.contains("Canary"),"clean output reload")
            }
        }catch{print("FAILED",name,error.localizedDescription);failures+=1}
    }
    for f in ["bad.docx","macro.docx","entity.docx"] {
        try check((try? Document.open(dir.appendingPathComponent(f)))==nil,"reject "+f)
    }
    let source=Document(text:"Monica visited London to work with Microsoft on moonrise. Profit was AED 2 million. Our team reviewed the report. We will meet tomorrow. Please check these details.",note:"")
    let r=try Review(source,custom:["moonrise"],engine:js)
    try check(r.predictions>0 && !r.content.masked.contains("London") && !r.content.masked.contains("moonrise"),"name model and manual terms")
    try check((try? r.validate(r.content.masked+" MOONRISE",summary:false))==nil,"newly disclosed private text is blocked")
    let k=try Intelligence.highlights(r.content.masked)
    try check(!k.isEmpty && !k.contains("London"),"sentence embeddings")
    let long=Document(text:(0..<1150).map{"Revenue was AED \($0+100)."}.joined(separator:"\n"),note:"")
    let big=try Review(long,custom:[],engine:js)
    try check(try big.restore(big.content.masked)==long.text,"large document")
    print("Native engine checks complete",failures,"failures");if failures>0{exit(1)}
 }
}
