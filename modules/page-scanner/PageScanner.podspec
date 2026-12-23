require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "PageScanner"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = "https://nitro.margelo.com"
  s.license      = "MIT"
  s.author       = ""
  s.platforms    = { :ios => "16.4" }
  s.source       = { :git => "" }
  s.source_files = "ios/**/*.swift"
  s.frameworks   = ["AVFoundation", "CoreImage", "Vision"]

  load "nitrogen/generated/ios/PageScanner+autolinking.rb"
  add_nitrogen_files(s)

  s.dependency "VisionCamera"
  s.dependency "React-jsi"
  s.dependency "React-callinvoker"
  install_modules_dependencies(s)
end
