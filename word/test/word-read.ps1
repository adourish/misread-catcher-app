# Usage: powershell -File word/test/word-read.ps1 -Folder <folder made by make_docs.py>. Run only when Word is closed.
# Opens each made-up test file in real Word, read-only and hidden, lists its paragraphs, and closes it unsaved.
# Not added to recent files. Never touches any other document.
param([string]$Folder)
$w = New-Object -ComObject Word.Application
$w.Visible = $false
$w.DisplayAlerts = 0
$out = @{}
try {
  foreach ($f in Get-ChildItem $Folder -Filter "made-up-*.docx") {
    # Open(FileName, ConfirmConversions, ReadOnly, AddToRecentFiles)
    $d = $w.Documents.Open($f.FullName, $false, $true, $false)
    $ps = @()
    foreach ($p in $d.Paragraphs) { $ps += ($p.Range.Text -replace "[\r\a]+$", "") }
    $out[$f.BaseName -replace "^made-up-", ""] = $ps
    $d.Saved = $true
    $d.Close(0)   # 0 = do not save
  }
} finally { $w.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($w) }
$out | ConvertTo-Json -Depth 3 -Compress | Out-File -Encoding utf8 (Join-Path $Folder "word-paragraphs.json")
"done"
