import SwiftUI
import AppKit
private let ink=Color(red:0.07,green:0.16,blue:0.23)
private let accent=Color(red:0.01,green:0.40,blue:0.34)
private let mint=Color(red:0.52,green:0.93,blue:0.79)
private let line=Color(red:0.84,green:0.88,blue:0.89)
private let paper=Color(red:0.96,green:0.97,blue:0.98)

struct LocalText:NSViewRepresentable{
    var value:String
    var edited:((String)->Void)?=nil
    var highlight=false
    class Delegate:NSObject,NSTextViewDelegate {
        var update:((String)->Void)?
        func textDidChange(_ notification:Notification){
            if let editor=notification.object as? NSTextView {update?(editor.string)}
        }
    }
    func makeCoordinator()->Delegate {Delegate()}
    func makeNSView(context:Context)->NSScrollView{
        let scroller=NSTextView.scrollableTextView()
        let t=scroller.documentView as! NSTextView
        t.isRichText=false;t.isAutomaticTextCompletionEnabled=false
        t.isAutomaticQuoteSubstitutionEnabled=false;t.isAutomaticDashSubstitutionEnabled=false
        t.isAutomaticLinkDetectionEnabled=false;t.isContinuousSpellCheckingEnabled=false
        t.isGrammarCheckingEnabled=false;t.isAutomaticSpellingCorrectionEnabled=false
        t.isAutomaticTextReplacementEnabled=false;t.isAutomaticDataDetectionEnabled=false
        t.writingToolsBehavior = .none;t.isSelectable=true;t.allowsUndo=false
        t.isAutomaticTextCompletionEnabled=false;t.isEditable=edited != nil
        t.textContainerInset=NSSize(width:14,height:16)
        t.font=NSFont.systemFont(ofSize:15)
        t.delegate=context.coordinator
        scroller.drawsBackground=false;t.drawsBackground=false
        return scroller
    }
    func updateNSView(_ scroller:NSScrollView,context:Context){
        let t=scroller.documentView as! NSTextView
        context.coordinator.update=edited
        t.isEditable=edited != nil
        if t.string==value{return}
        let para=NSMutableParagraphStyle();para.lineSpacing=6;para.paragraphSpacing=5;para.defaultTabInterval=104;para.tabStops=[]
        let styled=NSMutableAttributedString(string:value,attributes:[.font:NSFont.systemFont(ofSize:15),.foregroundColor:NSColor(red:0.08,green:0.16,blue:0.22,alpha:1),.paragraphStyle:para])
        if highlight,let regex=try? NSRegularExpression(pattern:"\\[[A-Z]+_[0-9]{2,4}\\]"){
            for hit in regex.matches(in:value,range:NSRange(location:0,length:styled.length)) {
                let key=(value as NSString).substring(with:hit.range)
                let color:NSColor
                if key.contains("AMOUNT") || key.contains("NUMBER") || key.contains("RATE") {color = NSColor(red:0.51,green:0.25,blue:0.02,alpha:1)}
                else if key.contains("PERSON") || key.contains("CONTACT"){color = NSColor(red:0.10,green:0.27,blue:0.65,alpha:1)}
                else if key.contains("ORG") || key.contains("PRIVATE"){color = NSColor(red:0.38,green:0.19,blue:0.59,alpha:1)}
                else {color=NSColor(red:0,green:0.36,blue:0.30,alpha:1)}
                styled.addAttributes([.font:NSFont.monospacedSystemFont(ofSize:13,weight:.semibold),.foregroundColor:color,.backgroundColor:color.withAlphaComponent(0.10)],range:hit.range)
            }
        }
        t.textStorage?.setAttributedString(styled)
        t.setSelectedRange(NSRange(location:0,length:0));t.scrollToBeginningOfDocument(nil)
    }
}
struct RailItem:View{
    var title:String
    var icon:String
    var selected=false
    var action:()->Void
    var body:some View{
        Button(action:action){
            HStack(spacing:10){Image(systemName:icon).frame(width:18).foregroundStyle(selected ? mint:.white.opacity(0.72));Text(title);Spacer()}
                .padding(.horizontal,10).padding(.vertical,9).background(selected ? Color.white.opacity(0.12):.clear,in:RoundedRectangle(cornerRadius:8)).contentShape(Rectangle())
        }.buttonStyle(.plain).foregroundStyle(.white)
    }
}
struct Studio:View{
    @StateObject private var state=Workspace()
    var rail:some View{
        VStack(alignment:.leading,spacing:4){
            HStack(spacing:10){
                Image(systemName:"rectangle.stack.badge.person.crop.fill").font(.system(size:26)).foregroundStyle(mint)
                Text("BriefVeil").font(.system(size:19,weight:.bold,design:.rounded)).foregroundStyle(.white)
            }.padding(.vertical,16).padding(.leading,6)
            Button{state.open()}label:{Label("Open document",systemImage:"folder").font(.system(size:14,weight:.semibold)).foregroundStyle(ink).frame(maxWidth:.infinity).padding(.vertical,12).background(mint,in:RoundedRectangle(cornerRadius:9))}
                .buttonStyle(.plain).keyboardShortcut("o")
            Text("PDF, DOCX, XLSX, TXT or CSV").font(.caption).foregroundStyle(.white.opacity(0.7)).padding(.horizontal,3).padding(.vertical,5)
            RailItem(title:"Team workspace ↗",icon:"person.2.fill"){state.openTeam()}
            RailItem(title:"Enter text",icon:"square.and.pencil"){state.edit(true)}
            RailItem(title:"Scan PDF · English",icon:"text.viewfinder"){state.open(true)}
            Text("Fictional examples").font(.system(size:12,weight:.medium)).foregroundStyle(.white.opacity(0.62)).padding(.leading,10).padding(.top,20).padding(.bottom,4)
            ForEach(Example.allCases){e in RailItem(title:e.rawValue,icon:e.icon,selected:state.example==e){state.choose(e)}}
            Spacer()
            Divider().overlay(Color.white.opacity(0.16))
            RailItem(title:"Privacy & help",icon:"info.circle"){state.drawer = .info}
            RailItem(title:"Clear session",icon:"trash"){state.clear()}
            Label("On this Mac",systemImage:"lock.shield.fill").font(.system(size:12,weight:.medium)).foregroundStyle(mint).padding(.leading,10).padding(.top,8)
        }.padding(16).frame(width:220).background(ink)
    }
    var head:some View{
        HStack{
            VStack(alignment:.leading,spacing:5){
                Text(state.onDraft ? "Review the draft":"Mask sensitive details").font(.system(size:28,weight:.bold)).foregroundStyle(ink)
                Text(state.onDraft ? "Verify every statement against the source.":"Check names, figures and context before using the local models.").foregroundStyle(.secondary)
            }
            Spacer()
            if state.review != nil && !state.busy{
                if state.hasResult{
                    Button(state.onDraft ? "View source":"View draft"){if state.onDraft{state.showSource()}else{state.onDraft=true}}
                }
                Button{state.proposeExport()}label:{Label("Export",systemImage:"square.and.arrow.up")}
                    .disabled(!state.approved || (state.onDraft && state.draft.isEmpty))
            }
        }.controlSize(.large)
    }
    func panel(_ title:String,_ icon:String,_ value:String,highlight:Bool=false,editing:Bool=false,hint:String="")->some View{
        VStack(alignment:.leading,spacing:0){
            HStack{
                Label(title,systemImage:icon).font(.system(size:14,weight:.semibold)).foregroundStyle(highlight ? accent:ink)
                Spacer()
                if title=="Original text"{Button("Edit"){state.edit(false)}.controlSize(.small)}
                if title=="Masked preview"{
                    Toggle("Hide context",isOn:$state.hide).toggleStyle(.switch).controlSize(.small).onChange(of:state.hide){_,_ in state.switchMask()}
                }
            }.padding(.horizontal,16).frame(height:52)
            Divider()
            if value.isEmpty && !hint.isEmpty{
                Text(hint).foregroundStyle(.secondary).padding(20).frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
            } else {
                LocalText(value:value,edited:editing ? {s in state.draft=s;state.restored=""}:nil,highlight:highlight)
            }
        }.frame(maxWidth:.infinity,maxHeight:.infinity).background(highlight ? Color(red:0.955,green:0.986,blue:0.979):.white,in:RoundedRectangle(cornerRadius:13))
        .clipShape(RoundedRectangle(cornerRadius:13)).overlay(RoundedRectangle(cornerRadius:13).stroke(line))
    }
    func review(_ r:Review)->some View{
        VStack(spacing:14){
            HStack{
                Text("\(r.content.order.count) matches").fontWeight(.semibold)
                Text("·  \(r.content.rows.count) unique  ·  \(r.predictions) model detections").foregroundStyle(.secondary)
                Spacer()
                Button("Check change"){state.drawer = .compare}.disabled(r.amounts.count<2)
                Button{state.adjust()}label:{Label("Mask a phrase",systemImage:"plus")}
                Button{state.search="";state.drawer = .map}label:{Label("Replacements",systemImage:"key")}.disabled(r.content.rows.isEmpty)
            }
            HStack(spacing:12){
                panel("Original text","doc.text",r.document.text)
                panel("Masked preview","eye.slash",state.masked,highlight:true,hint:"No fields found. Add the missing phrases manually.")
            }
            HStack(alignment:.center,spacing:14){
                Toggle("I checked the masked text",isOn:$state.approved).toggleStyle(.checkbox).disabled(r.content.rows.isEmpty || !r.content.alert.isEmpty)
                Spacer()
                Picker("Task",selection:$state.task) {
                    ForEach(WriterTask.allCases){job in Text(job.rawValue).tag(job).disabled(state.hide && job != .manual)}
                }.labelsHidden().frame(width:160)
                Button(state.task == .manual ? "Open editor":"Run locally"){state.generate()}.buttonStyle(.borderedProminent).controlSize(.large).disabled(!state.canWrite)
            }
            HStack{
                Image(systemName:state.task.model ? "apple.intelligence":"lock.fill")
                Text(state.hide ? "Only field placeholders remain. Their types and order can still give clues." : (state.task == .highlights ? "Local sentence embeddings select up to three sentences. The result stays masked." : (state.task.model ? "Only the masked preview is passed to Apple’s on-device writer. Review the result." : "Edit the masked text by hand. Preserve the placeholder order.")))
                Spacer()
            }.font(.callout).foregroundStyle(.secondary)
        }
    }
    var drafting:some View{
        VStack(spacing:14){
            HStack(spacing:12){
                panel(state.drafted == .highlights ? "Key sentences":"Masked draft","text.alignleft",state.draft,highlight:state.drafted == .highlights,editing:state.drafted != .highlights)
                if state.drafted == .highlights {
                    panel("Masked source","doc.text",state.masked,highlight:true)
                } else {
                    panel("Restored draft","key",state.restored,hint:"Restore after checking each placeholder. The original details appear here only after verification.")
                }
            }
            HStack{
                Button("Back to masking"){state.showSource()}
                Spacer()
                if state.drafted != .highlights{
                    Text("Keep all placeholders in the original order.").foregroundStyle(.secondary)
                    Button("Restore locally"){state.restore()}.buttonStyle(.borderedProminent).disabled(state.draft.isEmpty)
                }
            }.controlSize(.large)
        }
    }
    var body:some View{
        HStack(spacing:0){
            rail
            VStack(alignment:.leading,spacing:19){
                head
                if !state.status.isEmpty{
                    HStack(alignment:.top,spacing:8){
                        Image(systemName:state.warning ? "exclamationmark.triangle.fill":"info.circle")
                        Text(state.status).fixedSize(horizontal:false,vertical:true)
                        Spacer()
                    }.padding(12).foregroundStyle(state.warning ? Color.brown:Color(red:0.2,green:0.31,blue:0.39)).background(state.warning ? Color.orange.opacity(0.10):Color.blue.opacity(0.055),in:RoundedRectangle(cornerRadius:10))
                }
                if state.busy {
                    VStack(spacing:16){ProgressView();Text(state.phase);Button("Cancel"){state.stop()}}.frame(maxWidth:.infinity,maxHeight:.infinity)
                }else if let r=state.review{
                    if state.onDraft{drafting}else{review(r)}
                }else{
                    VStack(spacing:16){
                        Image(systemName:state.warning ? "lock.doc":"doc.text.magnifyingglass").font(.system(size:44)).foregroundStyle(accent)
                        Text(state.warning ? "Review stopped":"Start a local review").font(.title2.bold())
                        Text("Choose a fictional document or type an example.").foregroundStyle(.secondary)
                        Button("Open document"){state.open()}.controlSize(.large).buttonStyle(.borderedProminent)
                    }.frame(maxWidth:.infinity,maxHeight:.infinity)
                }
            }.padding(26).background(paper)
        }.background(paper).tint(accent).preferredColorScheme(.light)
        .frame(minWidth:1000,minHeight:660)
        .sheet(item:$state.drawer){d in Details(state:state,kind:d).preferredColorScheme(.light).tint(accent)}
        .onAppear{if !state.started{state.started=true;state.choose(.finance)}}
        .onDisappear{state.clear()}
    }
}
