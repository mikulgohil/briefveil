import Foundation

struct Problem: LocalizedError {
    let errorDescription: String?
    init(_ message:String) { errorDescription=message }
}
private let broken = Problem("This Office document is encrypted, damaged, oversized or unsupported. Save a plain DOCX or XLSX copy locally.")
extension Data {
    var crc: UInt32 { withUnsafeBytes { checksumPB($0.bindMemory(to: UInt8.self).baseAddress,UInt32(count)) } }
    mutating func u16(_ n:Int) { append(UInt8(n & 255)); append(UInt8((n >> 8) & 255)) }
    mutating func u32(_ n:Int) { u16(n); u16(n >> 16) }
}

// Read only explicitly selected package members, in memory. Never unpack to a path.
struct OfficePackage {
    struct Member { let offset:Int; let size:Int; let packed:Int; let method:Int; let crc:Int }
    let bytes:Data
    private(set) var files=[String:Member]()
    init(_ data:Data) throws {
        bytes=data
        guard data.count>=22, data.count<=32_000_000 else {throw broken}
        func word(_ i:Int)->Int { Int(data[i]) + (Int(data[i+1]) << 8) }
        func long(_ i:Int)->Int { word(i)+(word(i+2)<<16) }
        guard let tail=stride(from:data.count-22,through:max(0,data.count-65557),by:-1).first(where:{long($0)==0x06054b50 && $0+22+word($0+20)==data.count}),
              word(tail+4)==0,word(tail+6)==0, word(tail+8)==word(tail+10),word(tail+10)<=3500 else {throw broken}
        let central=long(tail+16)
        guard central+long(tail+12)==tail else {throw broken}
        var p=central, total=0
        for _ in 0..<word(tail+10) {
            guard p+46<=tail, long(p)==0x02014b50, word(p+8)&1==0 else {throw broken}
            let len=word(p+28), next=p+46+len+word(p+30)+word(p+32), offset=long(p+42)
            guard next<=tail,offset+30<=central,long(offset)==0x04034b50,
                  let name=String(data:data.subdata(in:p+46..<p+46+len),encoding:.utf8),
                  !name.hasPrefix("/"),!name.contains("\\"),!name.split(separator:"/").contains(".."),
                  files[name]==nil else {throw broken}
            let content=offset+30+word(offset+26)+word(offset+28)
            let m=Member(offset:content,size:long(p+24),packed:long(p+20),method:word(p+10),crc:long(p+16))
            total+=m.size
            guard total<=100_000_000,content+m.packed<=central,word(offset+8)==m.method, word(offset+6)&1==0 else {throw broken}
            if name.lowercased().hasSuffix("vbaproject.bin") { throw Problem("Macro-enabled documents are blocked. Save a macro-free copy first.") }
            files[name]=m
            p=next
        }
        guard p==tail else {throw broken}
    }
    func read(_ name:String)throws->Data{
        guard let m=files[name], m.size>0,m.size<=16_000_000,m.packed>0 else {throw broken}
        let raw=bytes.subdata(in:m.offset..<m.offset+m.packed)
        var result=Data()
        switch m.method {
        case 0: result=raw
        case 8:
            result=Data(count:m.size)
            let ok=result.withUnsafeMutableBytes { dst in
                raw.withUnsafeBytes { src in
                    unpackPB(src.bindMemory(to:UInt8.self).baseAddress,UInt32(raw.count),dst.bindMemory(to:UInt8.self).baseAddress,UInt32(m.size))
                }
            }
            guard ok != 0 else {throw broken}
        default:throw broken
        }
        guard result.count==m.size,Int(result.crc)==m.crc else {throw broken}
        return result
    }
    // Exports are new packages with a fixed allow-list. Source parts cannot pass through.
    static func write(_ parts:[String:String])->Data {
        var d=Data(), index=Data()
        for name in parts.keys.sorted() {
            let label=Data(name.utf8), payload=Data(parts[name]!.utf8), start=d.count
            var head=Data()
            for n in [20,0x800,0,0,33] {head.u16(n)}
            head.u32(Int(payload.crc));head.u32(payload.count);head.u32(payload.count)
            head.u16(label.count);head.u16(0)
            d.u32(0x04034b50);d.append(head);d.append(label);d.append(payload)
            index.u32(0x02014b50);index.u16(20);index.append(head)
            for _ in 0..<5 {index.u16(0)}
            index.u32(start);index.append(label)
        }
        let offset=d.count
        d.append(index);d.u32(0x06054b50);d.u32(0);d.u16(parts.count);d.u16(parts.count)
        d.u32(index.count);d.u32(offset);d.u16(0)
        return d
    }
}

final class Element {
    let name:String, attrs:[String:String]
    var text="", children=[Element]()
    init(_ tag:String,_ a:[String:String]=[:]){name=tag;attrs=a}
    func all(_ tag:String)->[Element] {
        var result=[Element]()
        func visit(_ n:Element){
            if n.name==tag {result.append(n)}
            else {for ch in n.children {visit(ch)}}
        }
        visit(self)
        return result
    }
    func first(_ tag:String)->Element?{ children.first{$0.name==tag} }
    var richText:String{all("t").map(\.text).joined()}
}
private final class Reader:NSObject,XMLParserDelegate {
    var nodes=[Element("root")], count=0
    func parser(_ p:XMLParser,didStartElement tag:String,namespaceURI:String?,qualifiedName:String?,attributes attrs:[String:String]=[:]){
        count+=1
        if count>200_000 || nodes.count>60 {p.abortParsing();return}
        let node=Element(String(tag.split(separator:":").last ?? ""),attrs)
        nodes.last?.children.append(node);nodes.append(node)
    }
    func parser(_ p:XMLParser,foundCharacters s:String){if nodes.last?.name=="t" || nodes.last?.name=="v" {nodes.last?.text+=s}}
    func parser(_ p:XMLParser,foundCDATA block:Data){if let v=String(data:block,encoding:.utf8){parser(p,foundCharacters:v)}}
    func parser(_ p:XMLParser,didEndElement tag:String,namespaceURI:String?,qualifiedName:String?){ if nodes.count>1 {nodes.removeLast()} }
}
extension OfficePackage {
    func xml(_ name:String)throws->Element {
        let d=try read(name)
        guard let value=String(data:d,encoding:.utf8), !value.contains("\0"), !value.contains("<!DOCTYPE"), !value.contains("<!ENTITY") else {throw broken}
        let p=XMLParser(data:d), r=Reader()
        p.shouldResolveExternalEntities=false;p.externalEntityResolvingPolicy = .never;p.delegate=r
        guard p.parse(), r.nodes.count==1,let root=r.nodes.first?.children.first else {throw broken}
        return root
    }
}
