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
  $h = New-Object System.Drawing.Drawing2D.GraphicsPath
  $h.AddString('H', $fam, 0, $EM, (New-Object System.Drawing.PointF 0, 0), $sf)
  $hb = $h.GetBounds()
  $r = [pscustomobject]@{ path = $p; inkL = $b.Left; inkW = $b.Width; capTop = $hb.Top; capH = $hb.Height }
  $glyphCache[$key] = $r
  return $r
}

function Get-Fams([string]$kind) {
  if ($kind -eq 'quiapo') { return @('Quiapo Free') }
  return @('Cubao Free Narrow', 'Cubao Free', 'Cubao Free Wide')
}

$WORD = 0.28; $JOIN = 0.05; $STACKGAP = 0.10

function Measure-Row($items, [double]$H, [string]$fam) {
  # returns natural width of a row of items at height H
  $total = 0.0; $first = $true
  foreach ($it in $items) {
    if (-not $first) { if ($it.join) { $total += $JOIN * $H } else { $total += $WORD * $H } }
    $first = $false
    if ($it.stack) {
      $k = $it.stack.Count
      $rh = ($H - $STACKGAP * $H * ($k - 1)) / $k
      $mx = 0.0
      foreach ($sub in $it.stack) { $w = Measure-Row $sub $rh $fam; if ($w -gt $mx) { $mx = $w } }
      $total += $mx
    } else {
      $hf = 1.0; if ($it.hf) { $hf = [double]$it.hf }
      $g = Get-Run $it.t $fam
      $total += ($hf * $H) * ($g.inkW / $g.capH)
    }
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
    if ($it.stack) {
      $k = $it.stack.Count
      $gap = $STACKGAP * $H
      $rh = ($H - $gap * ($k - 1)) / $k
      $mx = 0.0
      foreach ($sub in $it.stack) { $subW = Measure-Row $sub $rh $fam; if ($subW -gt $mx) { $mx = $subW } }
      $ws = $mx * $s
      $yy = $y0
      foreach ($sub in $it.stack) { Place-Row $sub $x $yy $ws $rh $fam $acc; $yy += $rh + $gap }
      $x += $ws
    } else {
      $hf = 1.0; if ($it.hf) { $hf = [double]$it.hf }
      $g = Get-Run $it.t $fam
      $itemH = $hf * $H
      $itemW = $itemH * ($g.inkW / $g.capH) * $s
      $y = $y0
      if ($it.va -eq 'center') { $y = $y0 + ($H - $itemH) / 2 } elseif ($it.va -eq 'bottom') { $y = $y0 + $H - $itemH }
      $acc.Add([pscustomobject]@{ t = $it.t; c = $it.c; fam = $fam; x = $x; y = $y; w = $itemW; h = $itemH; sx = 1.0 })
      $x += $itemW
    }
  }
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

$spec = Get-Content $specPath -Raw -Encoding UTF8 | ConvertFrom-Json
$out = New-Object System.Collections.ArrayList
$previews = New-Object System.Collections.ArrayList
foreach ($L in $spec.letterings) {
  $slot = $spec.slots.($L.slot)
  $W = [double]$slot.w; $H = [double]$slot.h
  $best = $null; $bestErr = 1e9
  foreach ($fam in (Get-Fams $L.font)) {
    $nat = Measure-Row $L.row $H $fam
    $err = [math]::Abs([math]::Log($W / $nat))
    if ($err -lt $bestErr) { $bestErr = $err; $best = $fam; $bestS = $W / $nat }
  }
  $acc = New-Object System.Collections.ArrayList
  $px = 0.0; $py = 0.0; $PW = $W; $PH = $H
  if ($bestS -lt 0.55) { $PH = $H * $bestS / 0.55; $py = ($H - $PH) / 2; $bestS = 0.55 }
  elseif ($bestS -gt 1.8) { $PW = $W * 1.8 / $bestS; $px = ($W - $PW) / 2; $bestS = 1.8 }
  Place-Row $L.row $px $py $PW $PH $best $acc | Out-Null
  $paths = @(); $clones = @()
  foreach ($pl in $acc) {
    $g = Get-Run $pl.t $pl.fam
    $sx = $pl.w / $g.inkW; $sy = $pl.h / $g.capH
    $m = New-Object System.Drawing.Drawing2D.Matrix ([single]$sx), 0, 0, ([single]$sy), ([single]($pl.x - $g.inkL * $sx)), ([single]($pl.y - $g.capTop * $sy))
    $cl = $g.path.Clone(); $cl.Transform($m)
    $d = To-SvgD $cl
    $paths += ('<path fill="' + $COLORS[$pl.c] + '" fill-rule="nonzero" d="' + $d + '"/>')
    $clones += [pscustomobject]@{ gp = $cl; c = $COLORS[$pl.c] }
  }
  $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (Fmt $W) + '" height="' + (Fmt $H) + '" viewBox="0 0 ' + (Fmt $W) + ' ' + (Fmt $H) + '">' + ($paths -join '') + '</svg>'
  $runs = ($acc | ForEach-Object { $_.t + ':' + $_.c }) -join ' '
  [void]$out.Add([pscustomobject]@{ id = $L.id; slot = $L.slot; w = $W; h = $H; font = $best; stretch = [math]::Round($bestS, 2); runs = $runs; svg = $svg })
  [void]$previews.Add([pscustomobject]@{ id = $L.id; w = $W; h = $H; clones = $clones; font = $best; s = $bestS })
}
$out | ConvertTo-Json -Depth 4 | Set-Content -Path $outJson -Encoding UTF8

# preview sheet: each lettering at 4x on black
$S = 4; $cols = 4; $cw = 100 * $S; $ch = 46 * $S
$rows = [math]::Ceiling($previews.Count / $cols)
$bmp = New-Object System.Drawing.Bitmap ($cols * $cw), ($rows * $ch)
$gr = [System.Drawing.Graphics]::FromImage($bmp)
$gr.SmoothingMode = 'AntiAlias'; $gr.Clear([System.Drawing.Color]::FromArgb(60, 60, 60))
$lf = New-Object System.Drawing.Font('Arial', 11)
for ($n = 0; $n -lt $previews.Count; $n++) {
  $pv = $previews[$n]
  $ox = ($n % $cols) * $cw + 8; $oy = [math]::Floor($n / $cols) * $ch + 18
  $gr.FillRectangle([System.Drawing.Brushes]::Black, $ox, $oy, $pv.w * $S, $pv.h * $S)
  $gr.DrawString(($pv.id + '  ' + $pv.font + '  x' + $pv.s.ToString('0.00', $inv)), $lf, [System.Drawing.Brushes]::White, $ox, $oy - 16)
  foreach ($c in $pv.clones) {
    $gp = $c.gp.Clone()
    $mm = New-Object System.Drawing.Drawing2D.Matrix ([single]$S), 0, 0, ([single]$S), ([single]$ox), ([single]$oy)
    $gp.Transform($mm)
    $br = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($c.c))
    $gr.FillPath($br, $gp)
  }
}
$bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
"done $($out.Count)"


