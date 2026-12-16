#ifndef StageDir
  #define StageDir "build\app"
#endif

[Setup]
AppId={{B4E7E241-9E3A-4C48-A6D9-3F7E1B6C2A10}
AppName=TypewriterKeys
AppVersion=1.0.0
AppPublisher=TypewriterKeys
DefaultDirName={localappdata}\Programs\TypewriterKeys
DefaultGroupName=TypewriterKeys
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
OutputDir=dist
OutputBaseFilename=TypewriterKeysSetup
SetupIconFile=typewriter.ico
UninstallDisplayIcon={app}\typewriter.ico
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Tasks]
Name: "startup"; Description: "Run automatically when Windows starts"; GroupDescription: "Additional options:"
Name: "desktopicon"; Description: "Create a &Desktop shortcut"; GroupDescription: "Additional options:"; Flags: unchecked

[Files]
Source: "{#StageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\TypewriterKeys"; Filename: "wscript.exe"; Parameters: """{app}\Typewriter.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\typewriter.ico"
Name: "{autodesktop}\TypewriterKeys"; Filename: "wscript.exe"; Parameters: """{app}\Typewriter.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\typewriter.ico"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "TypewriterKeys"; ValueData: "wscript.exe ""{app}\Typewriter.vbs"""; Flags: uninsdeletevalue; Tasks: startup

[Run]
Filename: "wscript.exe"; Parameters: """{app}\Typewriter.vbs"""; WorkingDir: "{app}"; Description: "Launch TypewriterKeys now"; Flags: nowait postinstall skipifsilent

[Code]
procedure StopRunningApp();
var
  ResultCode: Integer;
  Cmd: String;
begin
  Cmd := '-NoProfile -WindowStyle Hidden -Command "Get-CimInstance Win32_Process -Filter ''Name=''''node.exe'''''' | Where-Object { $_.CommandLine -like ''*'' + [Regex]::Escape(''' + ExpandConstant('{app}\main.js') + ''') + ''*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"';
  Exec('powershell.exe', Cmd, '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then
    StopRunningApp();
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
    StopRunningApp();
end;
