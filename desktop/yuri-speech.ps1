# Windows desktop speech. Only the main process supplies this fixed script.
# User text and grammar phrases arrive as JSON over stdin.
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$req = [Console]::In.ReadToEnd() | ConvertFrom-Json
Add-Type -AssemblyName System.Speech
if ($req.mode -eq 'speak') {
  $voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
  try {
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
  $choices = [System.Speech.Recognition.Choices]::new([string[]]$req.commands)
  $builder = [System.Speech.Recognition.GrammarBuilder]::new()
  $builder.Culture = $info.Culture
  $builder.Append($choices)
  $grammar = [System.Speech.Recognition.Grammar]::new($builder)
  $grammar.Name = 'commands'
  $engine.LoadGrammar($grammar)
  if ($req.mode -eq 'listen') { $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new()) }
  if ($req.wave) { $engine.SetInputToWaveFile($req.wave) }
  else { $engine.SetInputToDefaultAudioDevice() }
  $engine.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(850)
  [Console]::WriteLine('READY')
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
} finally { $engine.Dispose() }
