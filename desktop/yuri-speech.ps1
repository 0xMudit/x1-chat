# Windows desktop speech. Only the main process supplies this fixed script.
# User text and grammar phrases arrive as JSON over stdin.
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$req = [Console]::ReadLine() | ConvertFrom-Json
Add-Type -AssemblyName System.Speech
if ($req.device -or $req.pcm -or $req.mode -in @('devices','hold','test')) {
 Add-Type -TypeDefinition @'
__INPUT__
'@
}
if ($req.mode -eq 'devices') {
 $v=[System.Speech.Synthesis.SpeechSynthesizer]::new()
 try {
   [Console]::Write((@{devices=@([YuriInput]::Devices());voices=@($v.GetInstalledVoices()|Where-Object Enabled|ForEach-Object {$_.VoiceInfo.Name});languages=@([System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()|ForEach-Object {$_.Culture.Name})}|ConvertTo-Json -Compress))
 }finally{$v.Dispose()}
 return
}
if($req.mode -eq 'test'){
 $mic=[YuriInput]::new([string]$req.device)
 try{[Console]::WriteLine('READY');$sound=$mic.Capture($true);[Console]::Write((@{peak=[YuriInput]::Peak($sound)}|ConvertTo-Json -Compress))}finally{$mic.Dispose()}
 return
}
if ($req.pcm) {
  $mic=[YuriInput]::new([string]$req.device)
  try {
    [Console]::WriteLine('READY')
    $audio=if ($req.mode -eq 'hold') {$mic.Capture($false)} else {$mic.Utterance()}
    if ($audio.Length -lt 6400 -or [YuriInput]::Peak($audio) -lt 550) {[Console]::Write('{"silence":true}');return}
    [Console]::Write((@{pcm=[Convert]::ToBase64String($audio.ToArray())}|ConvertTo-Json -Compress))
  } finally {$mic.Dispose()}
  return
}
if ($req.mode -eq 'speak') {
  $voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
  try {
    if ($req.name) { $voice.SelectVoice([string]$req.name) }
    if ($req.rate) { $voice.Rate=[int]$req.rate }
    if ($req.wave) { $voice.SetOutputToWaveFile($req.wave) }
    $voice.Speak([string]$req.text)
    [Console]::Write('{"spoken":true}')
  } finally { $voice.Dispose() }
  return
}
$info = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers() |
  Where-Object { $_.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1
if (!$info) {
  [Console]::Write('{"error":"Install an English speech language in Windows Settings or type your request."}')
  return
}
$engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new($info)
try {
  if (!$req.dictate) {
  $choices = [System.Speech.Recognition.Choices]::new([string[]]$req.commands)
  $builder = [System.Speech.Recognition.GrammarBuilder]::new()
  $builder.Culture = $info.Culture
  $builder.Append($choices)
  $grammar = [System.Speech.Recognition.Grammar]::new($builder)
  $grammar.Name = 'commands'
  $engine.LoadGrammar($grammar)
  }
  if ($req.mode -in @('listen','hold')) { $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new()) }
  # Prepare only the recognizer. EOF, cancellation or any other input must never open a microphone.
  if ($req.prepare) {
    [Console]::WriteLine('PREPARED')
    if ([Console]::ReadLine() -cne 'BEGIN') { return }
  }
  if ($req.wave) { $engine.SetInputToWaveFile($req.wave) }
  elseif($req.device -or $req.mode -eq 'hold'){
    $mic=[YuriInput]::new([string]$req.device)
    $format=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
    if($req.mode -eq 'hold'){
      [Console]::WriteLine('READY')
      $recorded=$mic.Capture($false)
      $mic.Dispose()
      if($recorded.Length -lt 6400){[Console]::Write('{"silence":true}');return}
      $engine.SetInputToAudioStream($recorded,$format)
    }else{$engine.SetInputToAudioStream($mic,$format)}
  } else { $engine.SetInputToDefaultAudioDevice() }
  $engine.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(850)
  if($req.mode -ne 'hold'){[Console]::WriteLine('READY')}
  do {
    $result = $engine.Recognize([TimeSpan]::FromSeconds(9))
  } while (!$req.wave -and (
    ($req.mode -eq 'guard' -and !$result) -or
    ($req.mode -eq 'wake' -and (!$result -or $result.Confidence -lt 0.76))
  ))
  if (!$result) {
    [Console]::Write('{"silence":true}')
  } else {
    [Console]::Write((@{ text=$result.Text; confidence=$result.Confidence; grammar=$result.Grammar.Name } | ConvertTo-Json -Compress))
  }
} finally { $engine.Dispose(); if($mic){$mic.Dispose()} }
