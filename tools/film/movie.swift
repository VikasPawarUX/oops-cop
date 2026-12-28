import AVFoundation
import ImageIO
// swift movie.swift out.mp4 dir1 dir2 ... : joins numbered pictures into a silent 60 fps film
let a = CommandLine.arguments, url = URL(fileURLWithPath: a[1]); try? FileManager.default.removeItem(at: url)
let files = a[2...].flatMap { d in try! FileManager.default.contentsOfDirectory(atPath: d).filter { $0.hasSuffix(".jpg") }.sorted().map { d + "/" + $0 } }
let N = 1280, w = try! AVAssetWriter(outputURL: url, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: N, AVVideoHeightKey: N,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 14_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: 60, AVVideoMaxKeyFrameIntervalKey: 60]])
input.expectsMediaDataInRealTime = false
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: N, kCVPixelBufferHeightKey as String: N])
w.shouldOptimizeForNetworkUse = true; w.add(input); w.startWriting(); w.startSession(atSourceTime: .zero)
let space = CGColorSpace(name: CGColorSpace.sRGB)!
for (i, f) in files.enumerated() { autoreleasepool {
  while !input.isReadyForMoreMediaData { usleep(2000) }
  let img = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(URL(fileURLWithPath: f) as CFURL, nil)!, 0, nil)!
  var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); let b = pb!; CVPixelBufferLockBaseAddress(b, [])
  let c = CGContext(data: CVPixelBufferGetBaseAddress(b), width: N, height: N, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b), space: space, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
  c.draw(img, in: CGRect(x: 0, y: 0, width: N, height: N)); CVPixelBufferUnlockBaseAddress(b, []); ad.append(b, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: 60)) } }
w.endSession(atSourceTime: CMTime(value: CMTimeValue(files.count), timescale: 60)); input.markAsFinished(); let s = DispatchSemaphore(value: 0); w.finishWriting { s.signal() }; s.wait()
print(w.status == .completed ? "ok \(files.count) frames" : "failed \(String(describing: w.error))")
