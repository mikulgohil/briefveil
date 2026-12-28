import PDFKit
import Vision

// Render only the selected page, never attachments or PDF actions. Keep the pixel
// storage owned by Core Graphics until the recognizer has returned.
func localOCR(_ page:PDFPage)throws->String{
    guard let ref=page.pageRef else {throw Problem("Could not read page image.")}
    let box=ref.getBoxRect(.cropBox)
    guard box.width>0,box.height>0,box.width<50000,box.height<50000 else {throw Problem("Invalid page dimensions.")}
    let scale=1800.0/max(box.width,box.height)
    let portrait=ref.rotationAngle%180==0
    let w=Int(ceil((portrait ? box.width:box.height)*scale)),h=Int(ceil((portrait ? box.height:box.width)*scale))
    let bounds=CGRect(x:0,y:0,width:w,height:h)
    guard let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue) else {throw Problem("Could not render scan.")}
    ctx.setFillColor(gray:1,alpha:1);ctx.fill(bounds)
    ctx.concatenate(ref.getDrawingTransform(.cropBox,rect:bounds,rotate:0,preserveAspectRatio:true))
    ctx.drawPDFPage(ref)
    guard let image=ctx.makeImage() else {throw Problem("Could not prepare page image.")}
    for pass in 0...1 {
        try Task.checkCancellation()
        let request=VNRecognizeTextRequest()
        request.recognitionLevel = pass==0 ? .accurate : .fast
        request.usesLanguageCorrection=false
        request.recognitionLanguages=["en-US"]
        if pass==1 {request.revision=VNRecognizeTextRequestRevision1}
        do {
            let watchdog=DispatchWorkItem{request.cancel()}
            DispatchQueue.global().asyncAfter(deadline:.now()+20,execute:watchdog)
            defer{watchdog.cancel()}
            try VNImageRequestHandler(cgImage:image,options:[:]).perform([request])
            let result=(request.results ?? []).compactMap{$0.topCandidates(1).first?.string}.joined(separator:"\n")
            if !result.isEmpty || pass==1{return result}
        } catch {
            #if TESTING
            print("Vision pass",pass,(error as NSError).domain,(error as NSError).code)
            #endif
        }
    }
    throw Problem("Apple OCR failed. Open Team workspace and choose Scan PDF in English to try the bundled offline reader.")
}
