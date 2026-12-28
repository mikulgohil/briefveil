import SwiftUI
import UniformTypeIdentifiers

enum Example:String,CaseIterable,Identifiable{
    case finance="Financial update", languages="Mixed languages", sheet="Quarterly figures", blocked="Restricted record"
    var id:String{rawValue}
    var icon:String{switch self{case .finance:return "doc.text";case .languages:return "character.bubble";case .sheet:return "tablecells";case .blocked:return "lock.doc"}}
    var doc:Document{
        let text:String
        switch self {
        case .finance:text="Amina Patel confirmed that Cedar Bay Bank reported AED 3.2 billion in revenue, up 12.4% from last year.\n\nThe board will review Project Lantern on 15 March 2027. Please send the draft to Amina Patel at amina@example.com.\n\nThe internal code word is monsoon. The communications team will check the final wording before release."
        case .languages:text="الشركة: بنك الأفق التجريبي\nالاسم: ليلى مثال\nانخفض صافي الربح بنسبة ٢٨٪ إلى ٣٫٢ مليار درهم.\n\nनाम: रीना उदाहरण\nकुल बजट ₹१२ लाख है।\n\nનામ: નીલ ઉદાહરણ\nકુલ ખર્ચ ૮ લાખ રૂપિયા અને વૃદ્ધિ ૧૫ ટકા છે."
        case .sheet:text="Client: Juniper Example Bank\n\nMetric\tFY25\tFY26\nRevenue\t3,210\t4,180\nProfit\t480\t532\nChange\t-2.5%\t10.8%\n\nContact: Sara Example"
        case .blocked:text="Strictly confidential\nPassword: fictional-example-only"
        }
        return Document(text:text,note:self == .finance ? "Fictional example. Try adding “monsoon” to the private phrases. Check what context remains." : "Fictional example for testing. Review the original before relying on matches.")
    }
}
enum Drawer:String,Identifiable{case source,phrases,map,info,export,compare;var id:String{rawValue}}
@MainActor final class Workspace:ObservableObject{
    var started=false
    @Published var confirmed=false
    @Published var review:Review?
    @Published var example:Example?
    @Published var phase=""; @Published var status=""
    @Published var warning=false
    @Published var input=""; @Published var words=""; @Published var draft=""; @Published var restored=""
    @Published var drawer:Drawer?
    @Published var hide=false
    @Published var task:WriterTask = .highlights
    @Published var drafted:WriterTask?
    @Published var onDraft=false
    @Published var approved=false
    @Published var format:Output = .txt
    @Published var exportMode="Masked text"
    @Published var search=""
    @Published var prior=""; @Published var current=""
    private var phrases=[String]()
    private var worker: Task<Void,Never>?
    private var key=UUID()
    var masked:String {guard let r=review else{return ""};return hide ? r.fields:r.content.masked}
    var busy:Bool{!phase.isEmpty}
    var hasResult:Bool{!draft.isEmpty}
    var exportText:String{switch exportMode {case "Restored draft":return restored;case "Masked draft":return draft;default:return masked}}
    var canWrite:Bool{review?.content.alert.isEmpty==true && !masked.isEmpty && approved && !busy && (!hide || task == .manual)}
    private func report(_ s:String,_ flag:Bool=false){status=s;warning=flag}
    func openTeam(){
        guard let page=Bundle.main.url(forResource:"BriefVeil-Team",withExtension:"html"),
              let safari=NSWorkspace.shared.urlForApplication(withBundleIdentifier:"com.apple.Safari") else {
            report("Open the included BriefVeil-Team.html in Safari.",true)
            return
        }
        NSWorkspace.shared.open([page],withApplicationAt:safari,configuration:NSWorkspace.OpenConfiguration()){ [weak self] _, error in
            if error != nil {Task { @MainActor in self?.report("Open the included BriefVeil-Team.html in Safari.",true) }}
        }
    }
    func resetDraft(){draft="";restored="";drafted=nil;onDraft=false}
    func clear(){
        worker?.cancel();worker=nil;key=UUID();phase="";review=nil;example=nil
        drawer=nil;input="";words="";search="";prior="";current="";phrases=[];hide=false;approved=false;resetDraft();report("")
    }
    func stop(){
        worker?.cancel();worker=nil;key=UUID();phase="";report("Cancelled. No output was saved.")
    }
    func start(_ loading:String,example keyExample:Example?=nil,terms:[String]=[],_ load:@escaping ()throws->Document){
        clear();example=keyExample;phrases=terms
        let stamp=key
        phase=loading
        Task{ [weak self] in
            try? await Task.sleep(nanoseconds:90_000_000_000)
            guard let self,self.key==stamp,self.busy else{return}
            self.stop()
            self.report("Local import timed out. Try a smaller file or a text-based PDF.",true)
        }
        guard let engine=Bundle.main.url(forResource:"mask",withExtension:"js") else{phase="";report("Missing local masking rules. Rebuild the application.",true);return}
        let work=Task.detached(priority:.userInitiated){ ()throws->Review in
            let doc=try load();try Task.checkCancellation()
            return try Review(doc,custom:terms,engine:engine)
        }
        worker=Task{
            do{
                let result=try await withTaskCancellationHandler(operation:{try await work.value},onCancel:{work.cancel()})
                guard stamp==key else{return}
                phase="";review=result
                let unmatched=terms.filter{term in !result.content.rows.contains{$0.type=="PRIVATE" && $0.value.localizedCaseInsensitiveContains(term)}}
                if !result.content.alert.isEmpty {report(result.content.alert,true)}
                else if !unmatched.isEmpty {report("\(unmatched.count) private phrase(s) were not found. Check spelling and all remaining text.",true)}
                else if result.content.rows.isEmpty {report("No matches found. Add private phrases or revise the text before drafting.",true)}
                else {report(result.document.note)}
            }catch{
                guard stamp==key else{return}
                phase=""
                report((error as? Problem)?.errorDescription ?? "Cannot read the document locally. Check the format and your file access.",true)
            }
        }
    }
    func showSource(){
        onDraft=false
        if let review {if review.content.alert.isEmpty {report(review.document.note)} else {report(review.content.alert,true)}}
    }
    func choose(_ e:Example){start("Checking example",example:e){e.doc}}
    func open(_ ocr:Bool=false){
        let p=NSOpenPanel()
        p.title=ocr ? "Recognize every PDF page" : "Open a local document"
        p.allowedContentTypes=(ocr ? ["pdf"]:["pdf","docx","xlsx","txt","csv"]).compactMap{UTType(filenameExtension:$0)}
        p.allowsMultipleSelection=false;p.canChooseDirectories=false
        p.message="Choose a file outside cloud-synced folders. Original documents stay unchanged."
        guard p.runModal() == .OK,let url=p.url else{return}
        start(ocr ? "Reading page images locally" : "Reading document and checking names"){try Document.open(url,forceOCR:ocr)}
    }
    func edit(_ fresh:Bool){input=fresh ? "":review?.document.text ?? "";words=fresh ? "":phrases.joined(separator:"\n");drawer = .source}
    func adjust(){words=phrases.joined(separator:"\n");drawer = .phrases}
    func apply(_ dialog:Drawer){
        guard dialog == .source || review != nil else{return}
        let terms=words.components(separatedBy:.newlines).map{$0.trimmingCharacters(in:.whitespaces)}.filter{!$0.isEmpty}
        let doc=dialog == .source ? Document(text:input,note:"Edited text · Review names, amounts and context.") : review!.document
        start("Applying private phrases",terms:terms){doc}
    }
    func switchMask(){approved=false;resetDraft();if hide{task = .manual}}
    func generate(){
        guard canWrite else{return}
        let data=masked, job=task, stamp=UUID()
        key=stamp;phase=task.model ? "Writing with Apple’s local model":"Preparing local draft"
        resetDraft()
        let work=Task.detached(priority:.userInitiated){try await Intelligence.write(job,masked:data)}
        worker=Task{
            do{
                let result=try await withTaskCancellationHandler(operation:{try await work.value},onCancel:{work.cancel()})
                guard key==stamp else{return}
                phase="";draft=result;drafted=job;onDraft=true
                do{try review?.validate(result,summary:job == .highlights)}
                catch{report(error.localizedDescription,true);return}
                if job == .highlights {report("Selected sentences stay masked. Shortened drafts cannot restore every placeholder.")}
                else if job.model && Intelligence.sentenceCount(result) < Intelligence.sentenceCount(data) {
                    report("The draft has fewer sentences than the source. Check for missing details before restoring or exporting.",true)
                } else {report("Check the facts and the placeholder order before restoring values.")}
            }catch{
                guard key==stamp else{return}
                phase="";report((error as? Problem)?.errorDescription ?? "Local writing unavailable. Nothing was sent.",true)
            }
        }
    }
    func restore(){
        guard drafted != .highlights,let review else{return}
        restored=""
        do{
            restored=try review.restore(draft)
            if Intelligence.sentenceCount(draft)<Intelligence.sentenceCount(masked){report("Values restored. Fewer sentences remain. Check the source for omitted information.",true)}
            else {report("Restored in memory. Check names, context and financial meaning against the original.")}
        }
        catch{report(error.localizedDescription,true)}
    }
    func proposeExport(){
        confirmed=false
        exportMode = onDraft ? "Masked draft":"Masked text"
        format = .txt;drawer = .export
    }
    func save(){
        let value=exportText,kind=format
        guard !value.isEmpty, approved,let review,review.content.alert.isEmpty,confirmed else{return}
        if exportMode != "Masked text" {
            do{
                try review.validate(draft,summary:drafted == .highlights)
                if exportMode=="Restored draft" {guard try review.restore(draft)==value else{throw Problem("Restore the latest draft again.")}}
            }catch{drawer=nil;report(error.localizedDescription,true);return}
        }
        let p=NSSavePanel()
        p.title="Save a new local copy";p.nameFieldStringValue="Review."+kind.rawValue
        p.allowedContentTypes=[UTType(filenameExtension:kind.rawValue) ?? .data]
        p.message="Choose a local, unsynced folder. This copy is plain text in your chosen format. Existing files cannot be replaced."
        guard p.runModal() == .OK,let url=p.url else{return}
        let scope=url.startAccessingSecurityScopedResource()
        defer{if scope{url.stopAccessingSecurityScopedResource()}}
        drawer=nil
        do{
            let parts=url.standardizedFileURL.resolvingSymlinksInPath().pathComponents
            if parts.contains("Mobile Documents") || parts.contains("CloudStorage") || parts.contains(where:{$0.hasPrefix("Dropbox") || $0.hasPrefix("OneDrive")}){throw Problem("Choose an unsynced folder on your Mac.")}
            if let values=try? url.deletingLastPathComponent().resourceValues(forKeys:[.isUbiquitousItemKey,.volumeIsLocalKey]),values.isUbiquitousItem==true || values.volumeIsLocal==false {throw Problem("Choose a local disk outside iCloud.")}
            let bytes=try kind.data(value)
            try bytes.write(to:url,options:.withoutOverwriting)
            report("Saved a new \(kind.rawValue.uppercased()) copy. Clear the session when finished.")
        }catch{report((error as? Problem)?.errorDescription ?? "Could not save. Choose a new file name in a writable local folder.",true)}
    }
}
