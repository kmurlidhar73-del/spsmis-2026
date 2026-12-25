# Moves your existing server and migration files into the new folders.
# Run it inside C:\Users\Admin\sps-mis  (see COPY-GUIDE.txt).
# It only MOVES files (nothing is deleted except the old one-time
# run-migration-015.cjs). Running it twice is safe.

$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path

if (-not (Test-Path "$root\server\index.cjs")) {
  Write-Host "Run this inside C:\Users\Admin\sps-mis (the folder that contains 'server')."
  exit 1
}

function Move-Into($from, $toFolder) {
  if (Test-Path $from) {
    New-Item -ItemType Directory -Force -Path $toFolder | Out-Null
    Move-Item -Path $from -Destination $toFolder -Force
    Write-Host "moved   $from"
  } else {
    Write-Host "skip    $from (not found)"
  }
}

# ---- server: admin level (common) ----
$s = "$root\server"
Move-Into "$s\auth\auth.cjs"          "$s\common\auth"
Move-Into "$s\auth\password.cjs"      "$s\common\auth"
Move-Into "$s\access.cjs"             "$s\common\auth"
Move-Into "$s\users.cjs"              "$s\common\users"
foreach ($f in 'banks','blocks','funders','households','panchayats','staff','subdistricts','vendors','villages') {
  Move-Into "$s\$f.cjs" "$s\common\masters"
}
Move-Into "$s\locations.cjs"          "$s\common\locations"
Move-Into "$s\locationPrograms.cjs"   "$s\common\locations"
Move-Into "$s\programs.cjs"           "$s\common\programs"

# ---- server: helper scripts ----
foreach ($f in 'check-db','dev-seed-users','inspect-master-columns','inspect-master-relations','list-tables') {
  Move-Into "$s\$f.cjs" "$s\tools"
}

# ---- server: watershed program ----
foreach ($f in 'structure-categories','structures','sor-entries','sor-tasks','land-records') {
  Move-Into "$s\programs\watershed\$f.cjs" "$s\programs\watershed\masters"
}
Move-Into "$s\programs\watershed\projects.cjs" "$s\programs\watershed\projects"

# ---- old files and empty folders ----
if (Test-Path "$s\run-migration-015.cjs") {
  Remove-Item "$s\run-migration-015.cjs"
  Write-Host "removed $s\run-migration-015.cjs (old one-time file)"
}
foreach ($d in "$s\auth", "$s\migrations") {
  if ((Test-Path $d) -and -not (Get-ChildItem $d -Force)) {
    Remove-Item $d
    Write-Host "removed empty folder $d"
  }
}

# ---- database migrations ----
$m = "$root\database\migrations"
$groups = @{
  "common"               = @('001','002','003','004','005','006','007','008','009','010','016','017','030','032','033','034','035')
  "watershed\masters"    = @('011','012','013','014','015')
  "watershed\estimates"  = @('018','019','020','021','022','023','024','025','026','027','028','029','036','037')
  "watershed\projects"   = @('031')
}
foreach ($g in $groups.Keys) {
  foreach ($n in $groups[$g]) {
    Move-Into "$m\${n}_*.sql" "$m\$g"
  }
}

Write-Host ""
Write-Host "Done. Now copy the files from the zip (step 4 of COPY-GUIDE.txt)."
