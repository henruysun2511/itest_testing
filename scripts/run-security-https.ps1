$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$certDir = Join-Path $projectRoot 'fixtures/security-https/.local'
$caPath = Join-Path $certDir 'ca.pem'
foreach ($required in @($caPath, (Join-Path $certDir 'server.pfx'), (Join-Path $certDir 'server.pass'))) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Missing local HTTPS fixture file: $required. Run scripts/setup-security-https.ps1 first." }
}

$env:NODE_EXTRA_CA_CERTS = $caPath
$env:SECURITY_HTTPS_SCAN = 'yes'
$env:SECURITY_HTTPS_FE_URL = 'https://localhost:3443/auth/login'
$env:SECURITY_HTTPS_API_URL = 'https://localhost:3444/api/v1/profiles'
$env:SECURITY_HTTPS_CA_CERT = 'fixtures/security-https/.local/ca.pem'

$logOut = Join-Path $certDir 'proxy.stdout.log'
$logErr = Join-Path $certDir 'proxy.stderr.log'
$proxy = Start-Process -FilePath 'node' -ArgumentList 'scripts/security-https-proxy.cjs' `
    -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput $logOut `
    -RedirectStandardError $logErr -PassThru
try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        $readyPorts = 0
        foreach ($port in @(3443,3444)) {
            $client = [Net.Sockets.TcpClient]::new()
            try {
                $connect = $client.ConnectAsync('127.0.0.1', $port)
                if ($connect.Wait(500) -and $client.Connected) { $readyPorts++ }
            }
            catch { }
            finally { $client.Dispose() }
        }
        if ($readyPorts -eq 2) { $ready = $true; break }
        Start-Sleep -Milliseconds 300
    }
    if (-not $ready) { throw "Local HTTPS proxies did not start. See $logErr" }

    Push-Location $projectRoot
    try {
        & node 'node_modules/jest/bin/jest.js' '--config' 'config/jest/jest.security.config.ts' '--runInBand' `
            '--runTestsByPath' 'tests/security/nfr-sec/https.spec.ts' `
            '--testNamePattern=SEC-SEC003-03|SEC-SEC004-07'
        exit $LASTEXITCODE
    }
    finally { Pop-Location }
}
finally {
    if ($proxy -and -not $proxy.HasExited) { Stop-Process -Id $proxy.Id -Force -ErrorAction SilentlyContinue }
}
