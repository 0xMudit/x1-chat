# Run only for the explicit selection shortcut. Never send keystrokes or touch the clipboard.
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$element=[System.Windows.Automation.AutomationElement]::FocusedElement
if(!$element -or $element.Current.IsPassword -or $element.Current.IsOffscreen){exit 0}
$pattern=$null
if(!$element.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern,[ref]$pattern)){exit 0}
$ranges=$pattern.GetSelection()
if(!$ranges -or $ranges.Count -ne 1){exit 0}
$text=$ranges[0].GetText(4000)
if($text -and $element.Equals([System.Windows.Automation.AutomationElement]::FocusedElement) -and !$element.Current.IsPassword){
  [Console]::Write($text)
}
