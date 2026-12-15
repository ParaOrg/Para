# Letters boards in the Stacked layout: one big word on the left, two small stacked lines on the right.
# Same font handling and outline export as letter.ps1. Geometry (the board's 89.65 x 30 content box):
#   big word 30 tall | 3 gap | stack column: line 1 13.5 tall, 3 gap, line 2 13.5 tall.
#   The big word (at its natural proportion) and the stack (at its longer line's natural width) are stretched
#   horizontally by one factor so that big + 3 + stack = 89.65. Each stack line then fills the stack width.
#   Stretch is kept between 0.55x and 1.8x, as in letter.ps1; past that the line is centred instead.
param([string]$specPath, [string]$outJson, [string]$outPng)
Add-Type -AssemblyName System.Drawing
$inv = [System.Globalization.CultureInfo]::InvariantCulture
$fonts = Join-Path $PSScriptRoot '..\..\src\design-system\foundation\fonts'
$pfc = New-Object System.Drawing.Text.PrivateFontCollection
foreach ($f in 'cubao\cubao-free-narrow.otf','cubao\cubao-free-regular.otf','cubao\cubao-free-wide.otf','quiapo\quiapo-free.ttf') { $pfc.AddFontFile((Join-Path $fonts $f)) }
$fams = @{}
foreach ($fm in $pfc.Families) { $fams[$fm.Name.Trim()] = $fm }
$sf = [System.Drawing.StringFormat]::GenericTypographic
$EM = 1000.0

$glyphCache = @{}
function Get-Run([string]$text, [string]$famName) {
  $key = "$famName|$text"
  if ($glyphCache.ContainsKey($key)) { return $glyphCache[$key] }
  $fam = $fams[$famName]
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.FillMode = 'Winding'
  $p.AddString($text, $fam, 0, $EM, (New-Object System.Drawing.PointF 0, 0), $sf)
  $b = $p.GetBounds()
  $hp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $hp.AddString('H', $fam, 0, $EM, (New-Object System.Drawing.PointF 0, 0), $sf)
  $hb = $hp.GetBounds()
  $r = [pscustomobject]@{ path = $p; inkL = $b.Left; inkW = $b.Width; capTop = $hb.Top; capH = $hb.Height }
  $glyphCache[$key] = $r
  return $r
}

function Get-Fams([string]$kind) {
  if ($kind -eq 'quiapo') { return @('Quiapo Free') }
  return @('Cubao Free Narrow', 'Cubao Free', 'Cubao Free Wide')
}

$WORD = 0.28; $JOIN = 0.05
$BOX_W = 89.65; $BOX_H = 30.0; $GAP = 3.0; $LINE_H = 13.5; $LINE_GAP = 3.0
$S_MIN = 0.55; $S_MAX = 1.8

function Measure-Row($items, [double]$H, [string]$fam) {
  $total = 0.0; $first = $true
  foreach ($it in $items) {
    if (-not $first) { if ($it.join) { $total += $JOIN * $H } else { $total += $WORD * $H } }
    $first = $false
    $hf = 1.0; if ($it.hf) { $hf = [double]$it.hf }
    $g = Get-Run $it.t $fam
    $total += ($hf * $H) * ($g.inkW / $g.capH)
  }
  return $total
}

function Place-Row($items, [double]$x0, [double]$y0, [double]$W, [double]$H, [string]$fam, $acc) {
  $nat = Measure-Row $items $H $fam
  $s = $W / $nat
  $x = $x0; $first = $true
  foreach ($it in $items) {
    if (-not $first) { if ($it.join) { $x += $JOIN * $H * $s } else { $x += $WORD * $H * $s } }
    $first = $false
    $hf = 1.0; if ($it.hf) { $hf = [double]$it.hf }
    $g = Get-Run $it.t $fam
    $itemH = $hf * $H
    $itemW = $itemH * ($g.inkW / $g.capH) * $s
    $y = $y0
    if ($it.va -eq 'center') { $y = $y0 + ($H - $itemH) / 2 } elseif ($it.va -eq 'bottom') { $y = $y0 + $H - $itemH }
    $acc.Add([pscustomobject]@{ t = $it.t; c = $it.c; fam = $fam; x = $x; y = $y; w = $itemW; h = $itemH }) | Out-Null
    $x += $itemW
  }
}

# Places a row into a W x H frame, applying the stretch limits (centred when past them).
function Fit-Row($items, [double]$W, [double]$H, [string]$fam, $acc) {
  $nat = Measure-Row $items $H $fam
  $s = $W / $nat
  $px = 0.0; $py = 0.0; $PW = $W; $PH = $H
  if ($s -lt $S_MIN) { $PH = $H * $s / $S_MIN; $py = ($H - $PH) / 2; $s = $S_MIN }
  elseif ($s -gt $S_MAX) { $PW = $W * $S_MAX / $s; $px = ($W - $PW) / 2; $s = $S_MAX }
  Place-Row $items $px $py $PW $PH $fam $acc
  return $s
}

$COLORS = @{ Y = '#E5E500'; G = '#70E500'; O = '#FFA601'; R = '#FF6900'; M = '#AC0003'; K = '#000000'; P = '#9A9A9A'; N = '#F6339A' }

function Fmt([double]$v) { return $v.ToString('0.###', $inv) }

function To-SvgD($gp) {
  $pts = $gp.PathPoints; $ty = $gp.PathTypes
  $sb = New-Object System.Text.StringBuilder
  $i = 0
  while ($i -lt $pts.Length) {
    $t = $ty[$i] -band 7
    if ($t -eq 0) { [void]$sb.Append('M' + (Fmt $pts[$i].X) + ' ' + (Fmt $pts[$i].Y)); $last = $i }
    elseif ($t -eq 1) { [void]$sb.Append('L' + (Fmt $pts[$i].X) + ' ' + (Fmt $pts[$i].Y)); $last = $i }
    elseif ($t -eq 3) {
      [void]$sb.Append('C' + (Fmt $pts[$i].X) + ' ' + (Fmt $pts[$i].Y) + ' ' + (Fmt $pts[$i+1].X) + ' ' + (Fmt $pts[$i+1].Y) + ' ' + (Fmt $pts[$i+2].X) + ' ' + (Fmt $pts[$i+2].Y))
      $i += 2; $last = $i
    }
    if ($ty[$last] -band 0x80) { [void]$sb.Append('Z') }
    $i++
  }
  return $sb.ToString()
}

function To-Svg($acc, [double]$W, [double]$H) {
  $paths = @(); $clones = @()
  foreach ($pl in $acc) {
    $g = Get-Run $pl.t $pl.fam
    $sx = $pl.w / $g.inkW; $sy = $pl.h / $g.capH
    $m = New-Object System.Drawing.Drawing2D.Matrix ([single]$sx), 0, 0, ([single]$sy), ([single]($pl.x - $g.inkL * $sx)), ([single]($pl.y - $g.capTop * $sy))
    $cl = $g.path.Clone(); $cl.Transform($m)
    $paths += ('<path fill="' + $COLORS[$pl.c] + '" fill-rule="nonzero" d="' + (To-SvgD $cl) + '"/>')
    $clones += [pscustomobject]@{ gp = $cl; c = $COLORS[$pl.c] }
  }
  $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (Fmt $W) + '" height="' + (Fmt $H) + '" viewBox="0 0 ' + (Fmt $W) + ' ' + (Fmt $H) + '">' + ($paths -join '') + '</svg>'
  return [pscustomobject]@{ svg = $svg; clones = $clones; runs = (($acc | ForEach-Object { $_.t + ':' + $_.c }) -join ' ') }
}

$spec = Get-Content $specPath -Raw -Encoding UTF8 | ConvertFrom-Json
$out = New-Object System.Collections.ArrayList
$previews = New-Object System.Collections.ArrayList
foreach ($B in $spec.stacked) {
  $best = $null; $bestErr = 1e9
  foreach ($fam in (Get-Fams $B.font)) {
    $natBig = Measure-Row $B.big $BOX_H $fam
    $natStack = [math]::Max((Measure-Row $B.l1 $LINE_H $fam), (Measure-Row $B.l2 $LINE_H $fam))
    $s = ($BOX_W - $GAP) / ($natBig + $natStack)
    $err = [math]::Abs([math]::Log($s))
    if ($err -lt $bestErr) { $bestErr = $err; $best = $fam; $bestS = $s; $bestNatBig = $natBig }
  }
  $sBig = [math]::Min([math]::Max($bestS, $S_MIN), $S_MAX)
  $bigW = $bestNatBig * $sBig
  $stackW = $BOX_W - $GAP - $bigW

  $accBig = New-Object System.Collections.ArrayList
  $sb = Fit-Row $B.big $bigW $BOX_H $best $accBig
  $acc1 = New-Object System.Collections.ArrayList
  $s1 = Fit-Row $B.l1 $stackW $LINE_H $best $acc1
  $acc2 = New-Object System.Collections.ArrayList
  $s2 = Fit-Row $B.l2 $stackW $LINE_H $best $acc2

  $parts = @(
    @{ part = 'Big'; acc = $accBig; w = $bigW; h = $BOX_H; s = $sb },
    @{ part = 'L1'; acc = $acc1; w = $stackW; h = $LINE_H; s = $s1 },
    @{ part = 'L2'; acc = $acc2; w = $stackW; h = $LINE_H; s = $s2 }
  )
  $pv = [pscustomobject]@{ id = $B.id; font = $best; items = @() }
  foreach ($p in $parts) {
    $r = To-Svg $p.acc $p.w $p.h
    [void]$out.Add([pscustomobject]@{ id = ($B.id + ' ' + $p.part); board = $B.id; part = $p.part; w = [math]::Round($p.w, 3); h = $p.h; font = $best; stretch = [math]::Round($p.s, 2); runs = $r.runs; svg = $r.svg })
    $ox = 0.0; $oy = 0.0
    if ($p.part -ne 'Big') { $ox = $bigW + $GAP }
    if ($p.part -eq 'L2') { $oy = $LINE_H + $LINE_GAP }
    $pv.items += [pscustomobject]@{ clones = $r.clones; ox = $ox; oy = $oy }
  }
  [void]$previews.Add($pv)
}
$out | ConvertTo-Json -Depth 4 | Set-Content -Path $outJson -Encoding UTF8

# Preview sheet: each board at 4x on black, in its 97.65 x 40 frame.
$S = 4; $cols = 3; $cw = 105 * $S; $ch = 52 * $S
$rows = [math]::Ceiling($previews.Count / $cols)
$bmp = New-Object System.Drawing.Bitmap ($cols * $cw), ($rows * $ch)
$gr = [System.Drawing.Graphics]::FromImage($bmp)
$gr.SmoothingMode = 'AntiAlias'; $gr.Clear([System.Drawing.Color]::FromArgb(60, 60, 60))
$lf = New-Object System.Drawing.Font('Arial', 11)
for ($n = 0; $n -lt $previews.Count; $n++) {
  $pv = $previews[$n]
  $bx = ($n % $cols) * $cw + 8; $by = [math]::Floor($n / $cols) * $ch + 20
  $gr.FillRectangle([System.Drawing.Brushes]::Black, $bx, $by, 97.65 * $S, 40 * $S)
  $gr.DrawString(($pv.id + '  ' + $pv.font), $lf, [System.Drawing.Brushes]::White, $bx, $by - 17)
  foreach ($it in $pv.items) {
    foreach ($c in $it.clones) {
      $gp = $c.gp.Clone()
      $mm = New-Object System.Drawing.Drawing2D.Matrix ([single]$S), 0, 0, ([single]$S), ([single]($bx + (4 + $it.ox) * $S)), ([single]($by + (5 + $it.oy) * $S))
      $gp.Transform($mm)
      $br = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($c.c))
      $gr.FillPath($br, $gp)
    }
  }
}
$bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
"done $($out.Count)"
