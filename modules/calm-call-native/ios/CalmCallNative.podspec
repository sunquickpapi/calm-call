Pod::Spec.new do |s|
  s.name           = 'CalmCallNative'
  s.version        = '1.0.0'
  s.summary        = "Calm Call's iPhone extras: quick actions and the Siri & Shortcuts bridge"
  s.description    = s.summary
  s.license        = 'MIT'
  s.author         = 'Muhammad Naufal'
  s.homepage       = 'https://github.com/sunquickpapi/calm-call'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/sunquickpapi/calm-call.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
