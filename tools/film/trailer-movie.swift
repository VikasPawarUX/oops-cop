import AVFoundation
import ImageIO
// swift trailer-movie.swift out.mp4 pictures sound.m4a : joins numbered 1920 x 1080 pictures into a 60 fps film and adds the sound
let a = CommandLine.arguments, out = URL(fileURLWithPath: a[1]), mute = URL(fileURLWithPath: a[2] + "-mute.mp4").standardizedFileURL; for u in [out, mute] { try? FileManager.default.removeItem(at: u) }
let files = try! FileManager.default.contentsOfDirectory(atPath: a[2]).filter { $0.hasSuffix(".jpg") }.sorted().map { a[2] + "/" + $0 }
let one = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(URL(fileURLWithPath: files[0]) as CFURL, nil)!, 0, nil)!, W = one.width, H = one.height
let w = try! AVAssetWriter(outputURL: mute, fileType: .mp4), input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 16_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: 60, AVVideoMaxKeyFrameIntervalKey: 60]])
input.expectsMediaDataInRealTime = false
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
w.add(input); w.startWriting(); w.startSession(atSourceTime: .zero); let space = CGColorSpace(name: CGColorSpace.sRGB)!
for (i, f) in files.enumerated() { autoreleasepool {
  while !input.isReadyForMoreMediaData { usleep(2000) }
  let img = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(URL(fileURLWithPath: f) as CFURL, nil)!, 0, nil)!
  var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); let b = pb!; CVPixelBufferLockBaseAddress(b, [])
  let c = CGContext(data: CVPixelBufferGetBaseAddress(b), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b), space: space, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
  c.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H)); CVPixelBufferUnlockBaseAddress(b, []); ad.append(b, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: 60)) } }
let end = CMTime(value: CMTimeValue(files.count), timescale: 60); w.endSession(atSourceTime: end); input.markAsFinished(); let s = DispatchSemaphore(value: 0); w.finishWriting { s.signal() }; s.wait()
guard w.status == .completed else { print("failed \(String(describing: w.error))"); exit(1) }
let film = AVURLAsset(url: mute), sound = AVURLAsset(url: URL(fileURLWithPath: a[3])), mix = AVMutableComposition()
for (asset, kind) in [(film, AVMediaType.video), (sound, AVMediaType.audio)] { let t = mix.addMutableTrack(withMediaType: kind, preferredTrackID: kCMPersistentTrackID_Invalid)!; try! t.insertTimeRange(CMTimeRange(start: .zero, duration: min(end, asset.duration)), of: asset.tracks(withMediaType: kind)[0], at: .zero) }
let ex = AVAssetExportSession(asset: mix, presetName: AVAssetExportPresetPassthrough)!; ex.outputURL = out; ex.outputFileType = .mp4; ex.shouldOptimizeForNetworkUse = true; ex.exportAsynchronously { s.signal() }; s.wait()
print(ex.status == .completed ? "ok \(files.count) pictures" : "failed \(String(describing: ex.error))")
