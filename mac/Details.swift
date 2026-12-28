import SwiftUI

struct Details:View{
    @ObservedObject var state:Workspace
    let kind:Drawer
    var title:String{
        switch kind{
        case .compare:return "Check percentage change"
        case .source:return "Enter or edit text"
        case .phrases:return "Additional private phrases"
        case .map:return "Local replacements"
        case .info:return "Working on this Mac"
        case .export:return "Export a clean copy"
        }
    }
    var body:some View{
        VStack(alignment:.leading,spacing:16){
            Text(title).font(.title2.bold())
            switch kind {
            case .compare:
                Text("Choose two original figures for the same metric, currency and scale. Use a positive prior value and a decimal point. Commas separate thousands.").fixedSize(horizontal:false,vertical:true)
                if let r=state.review{
                    Picker("Prior value",selection:$state.prior){
                        Text("Choose a figure").tag("")
                        ForEach(r.amounts){x in Text(x.token+"   "+x.value).tag(x.token)}
                    }
                    Picker("Current value",selection:$state.current){
                        Text("Choose a figure").tag("")
                        ForEach(r.amounts){x in Text(x.token+"   "+x.value).tag(x.token)}
                    }
                    Text(r.change(from:state.prior,to:state.current)).font(.title3.bold()).fixedSize(horizontal:false,vertical:true)
                    Text("Calculated on this device from the extracted values. Verify signs and units against the source. The result stays out of drafts and exports.").foregroundStyle(.secondary).fixedSize(horizontal:false,vertical:true)
                }
            case .source,.phrases:
                Text(kind == .source ? "Use fictional text for testing. Running a new review replaces this session.":"Enter one name, alias or phrase per line. Matches ignore case and expand to cover overlapping fields. This resets the draft and approval.").fixedSize(horizontal:false,vertical:true)
                LocalText(value:kind == .source ? state.input:state.words,edited:{s in if kind == .source{state.input=s}else{state.words=s}})
                    .frame(height:300).background(.white).border(Color.gray.opacity(0.4))
                Text(kind == .source ? "\(state.input.utf16.count) / 100,000 characters":"Up to 50 phrases of 240 characters each.").foregroundStyle(.secondary)
            case .map:
                Text("Values stay in this session. Look for mistakes before approving the text.")
                TextField("Find a value or placeholder",text:$state.search).textFieldStyle(.roundedBorder)
                Table((state.review?.content.rows ?? []).filter{state.search.isEmpty || $0.value.localizedCaseInsensitiveContains(state.search) || $0.token.localizedCaseInsensitiveContains(state.search)}){
                    TableColumn("Original"){item in Text(item.value).textSelection(.enabled)}
                    TableColumn("Placeholder"){item in Text(item.token).monospaced().textSelection(.enabled)}
                    TableColumn("Uses"){item in Text("\(item.uses)")}.width(50)
                }.frame(height:340)
            case .export:
                Text("Exports are newly built from text. Source formatting, pictures, comments, formulas, links and file metadata are not copied as objects.")
                Picker("Content",selection:$state.exportMode){
                    Text("Masked text").tag("Masked text")
                    if !state.draft.isEmpty{Text("Masked draft").tag("Masked draft")}
                    if !state.restored.isEmpty{Text("Restored draft").tag("Restored draft")}
                }.onChange(of:state.exportMode){_,_ in state.confirmed=false}
                Picker("Format",selection:$state.format){ForEach(Output.allCases){f in Text(f.rawValue.uppercased()).tag(f)}}.pickerStyle(.segmented)
                LocalText(value:state.exportText,highlight:true).frame(height:210).background(.white)
                if state.exportMode=="Restored draft"{Label("This copy contains original private values.",systemImage:"exclamationmark.triangle").foregroundStyle(.red)}
                Toggle("I reviewed this copy and will save it outside synced folders.",isOn:$state.confirmed)
            case .info:
                Group{
                    Text("Review before use").font(.headline)
                    Text("Use invented information until your company approves this workflow. Masks are reversible. Names, numbers in words and clues in the story can slip through. Add missing phrases yourself. A clean-looking preview is not proof of anonymity.")
                    Text("Local models").font(.headline)
                    Text("Apple Natural Language finds likely names and places. English sentence embeddings rank sentences. Coverage varies by language. Apple’s on-device model handles optional rewrites. No external service is used if a model fails.")
                    Text("Documents and drafts").font(.headline)
                    Text("Only extracted text enters the review. Review page order, OCR and cached spreadsheet figures. Shortened summaries stay masked. Use Edit manually for a complete round trip. Restoring checks order, not accuracy.")
                    Text("Storage").font(.headline)
                    Text("No app history or automatic export. Clear session releases the working copy. Your original, exports, clipboard, backups and system records are separate. Avoid cloud folders and synced clipboard tools.")
                }.fixedSize(horizontal:false,vertical:true)
            }
            HStack{
                Spacer()
                Button(kind == .info || kind == .map || kind == .compare ? "Done":"Cancel"){state.drawer=nil}.keyboardShortcut(.cancelAction)
                if kind == .source || kind == .phrases {
                    Button("Run review"){state.apply(kind)}.buttonStyle(.borderedProminent)
                        .disabled(kind == .source && (state.input.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty || state.input.utf16.count>Document.max))
                }else if kind == .export{
                    Button("Choose location…"){state.save()}.buttonStyle(.borderedProminent).disabled(!state.confirmed)
                }
            }.controlSize(.large)
        }.padding(25).frame(width:620)
        .onDisappear{state.input="";state.words="";state.search="";state.prior="";state.current=""}
    }
}
@main struct BriefVeil:App{
    @NSApplicationDelegateAdaptor(Delegate.self) private var delegate
    var body:some Scene{
        Window("BriefVeil",id:"main"){Studio()}.defaultSize(width:1200,height:760).windowResizability(.contentMinSize)
    }
    final class Delegate:NSObject,NSApplicationDelegate{
        func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
        func applicationShouldSaveSecureApplicationState(_ app:NSApplication)->Bool{false}
        func applicationShouldRestoreSecureApplicationState(_ app:NSApplication)->Bool{false}
    }
}
