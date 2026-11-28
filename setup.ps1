# Copy M3U file and setup project
$source = "C:\Users\kuzma\Downloads\tv_channels_5c789c3dc7_plus.m3u"
$dest = "C:\Users\kuzma\Desktop\IPTV\tv_channels_5c789c3dc7_plus.m3u"

Write-Host "Copying M3U file..." -ForegroundColor Cyan
Copy-Item $source $dest -Force
$size = (Get-Item $dest).Length / 1MB
Write-Host "✓ M3U file copied successfully ($($size.ToString('F2')) MB)" -ForegroundColor Green

Write-Host "`nInstalling npm dependencies..." -ForegroundColor Cyan
Set-Location "C:\Users\kuzma\Desktop\IPTV"
npm install

Write-Host "`n✓ Setup complete!" -ForegroundColor Green
Write-Host "`nTo start the app, run:" -ForegroundColor Yellow
Write-Host "  cd C:\Users\kuzma\Desktop\IPTV"
Write-Host "  npm run dev" -ForegroundColor White
