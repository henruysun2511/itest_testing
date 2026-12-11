$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$certDir = Join-Path $projectRoot 'fixtures/security-https/.local'
New-Item -ItemType Directory -Path $certDir -Force | Out-Null

$store = 'Cert:\CurrentUser\My'
$ca = $null
$server = $null
try {
    $ca = New-SelfSignedCertificate -Type Custom -Subject 'CN=ITEST local security test CA' `
        -CertStoreLocation $store -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 `
        -KeyExportPolicy Exportable -KeyUsage CertSign,CRLSign,DigitalSignature `
        -NotAfter (Get-Date).AddYears(2) `
        -TextExtension @('2.5.29.19={critical}{text}ca=1&pathlength=0')

    $server = New-SelfSignedCertificate -Type Custom -Subject 'CN=localhost' -Signer $ca `
        -CertStoreLocation $store -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 `
        -KeyExportPolicy Exportable -KeyUsage DigitalSignature,KeyEncipherment `
        -NotAfter (Get-Date).AddMonths(6) `
        -TextExtension @('2.5.29.17={text}DNS=localhost&DNS=host.docker.internal&IPAddress=127.0.0.1','2.5.29.37={text}1.3.6.1.5.5.7.3.1')

    $caCer = Join-Path $certDir 'ca.cer'
    Export-Certificate -Cert $ca -FilePath $caCer -Force | Out-Null
    $der = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($caCer).RawData
    $pemBody = [Convert]::ToBase64String($der, [Base64FormattingOptions]::InsertLineBreaks)
    [IO.File]::WriteAllText((Join-Path $certDir 'ca.pem'), "-----BEGIN CERTIFICATE-----`n$pemBody`n-----END CERTIFICATE-----`n", [Text.Encoding]::ASCII)

    $password = [Guid]::NewGuid().ToString('N')
    $securePassword = ConvertTo-SecureString $password -AsPlainText -Force
    Export-PfxCertificate -Cert $server -FilePath (Join-Path $certDir 'server.pfx') -Password $securePassword -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $certDir 'server.pass'), $password, [Text.Encoding]::ASCII)
    Remove-Item -LiteralPath $caCer -Force
    Write-Output "Created local test CA and loopback TLS certificate in $certDir"
}
finally {
    if ($server) { Remove-Item -LiteralPath ($store + '\' + $server.Thumbprint) -Force -ErrorAction SilentlyContinue }
    if ($ca) { Remove-Item -LiteralPath ($store + '\' + $ca.Thumbprint) -Force -ErrorAction SilentlyContinue }
}
