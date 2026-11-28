; NetShell's installer.
;
;   "C:\Users\<you>\AppData\Local\Programs\Inno Setup 6\ISCC.exe" installer\netshell.iss
;
; It lays the launcher down as the repository has it — the app folders plus the Electron runtime in
; node_modules — because the programs beside it are started with that same runtime (electron.exe and
; an app folder), which is also what makes their tiles appear on the Apps tab. Alongside them it can
; run one Ninite installer, so a fresh PC also gets the usual Windows programs in the same sitting.

#define AppName "NetShell"
#define AppVersion "0.1.0"
#define AppPublisher "theskysanctum"
#define ElectronExe "node_modules\electron\dist\electron.exe"
; The Ninite bundle the essentials task downloads and runs silently.
; The file the bundle is downloaded as, named once so the run entry and the download cannot disagree.
#define NiniteExe "ninite-essentials.exe"
#define NiniteUrl "https://ninite.com/.net10-.net4.8.1-.net8-.net9-.netx10-.netx8-.netx9-7zip-adoptjava8-adoptjavax11-adoptjavax17-adoptjavax21-adoptjavax25-adoptjavax8-adoptjdk8-adoptjdkx11-adoptjdkx17-adoptjdkx21-adoptjdkx25-adoptjdkx8-aspnet10-aspnet8-aspnet9-aspnetx10-aspnetx8-aspnetx9-audacity-bitwarden-brave-correttojdk8-correttojdkx11-correttojdkx17-correttojdkx21-correttojdkx25-correttojdkx8-correttojre8-correttojrex8-discord-dockerdesktop-edgewebview2-epic-gimp-git-githubdesktop-greenshot-handbrake-libreoffice-node.js22-node.js24-node.js26-obsstudio-putty-python-python3-pythonx3-steam-telegram-thunderbird-vcredist05-vcredist08-vcredist10-vcredist12-vcredist13-vcredist15-vcredistx05-vcredistx08-vcredistx10-vcredistx12-vcredistx13-vcredistx15-vlc-vscode-vstoruntime-whatsapp-winscp/"

[Setup]
AppId={{5F0B1C7E-9A24-4A6E-8F31-2B3D4C5E6A71}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=Netshell-Setup-{#AppVersion}
Compression=lzma2/max
SolidCompression=yes
; The wizard is dark to match the launcher it installs.
WizardStyle=modern dark
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; The Ninite run installs for every user and the app goes under Program Files, so this is an
; all-users install.
PrivilegesRequired=admin
UninstallDisplayIcon={app}\{#ElectronExe}
SetupLogging=yes
CloseApplications=yes

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"; Flags: checkedonce
Name: "essentials"; Description: "Install the usual programs too with Ninite (7-Zip, Brave, Discord, Steam, VLC, VS Code and the rest of the bundle)"; GroupDescription: "Extra programs:"; Flags: checkedonce

[Files]
; The launcher itself.
Source: "..\package.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\electron\*"; DestDir: "{app}\electron"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\src\*"; DestDir: "{app}\src"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\assets\*"; DestDir: "{app}\assets"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\vendor\*"; DestDir: "{app}\vendor"; Flags: ignoreversion recursesubdirs createallsubdirs
; Runtime dependencies and the Electron runtime the launcher and its programs both run on.
Source: "..\node_modules\*"; DestDir: "{app}\node_modules"; Flags: ignoreversion recursesubdirs createallsubdirs

; The programs that live beside the launcher, each its own app folder started with that runtime.
; A program's own node_modules is left out: it holds a copy of Electron that this installer already
; ships at the top level, which is what those programs find when they start. createallsubdirs is not
; used, so skipping it leaves no empty node_modules folder behind.
Source: "..\netshell-setup\*"; DestDir: "{app}\netshell-setup"; Excludes: "node_modules\*,*.log,.git\*"; Flags: ignoreversion recursesubdirs
Source: "..\netshell-roms\*"; DestDir: "{app}\netshell-roms"; Excludes: "node_modules\*,*.log,.git\*"; Flags: ignoreversion recursesubdirs
Source: "..\netshell-store\*"; DestDir: "{app}\netshell-store"; Excludes: "node_modules\*,*.log,.git\*"; Flags: ignoreversion recursesubdirs
Source: "..\netshell-downloads\*"; DestDir: "{app}\netshell-downloads"; Excludes: "node_modules\*,*.log,.git\*"; Flags: ignoreversion recursesubdirs
Source: "..\Netscapes\*"; DestDir: "{app}\Netscapes"; Excludes: "node_modules\*,*.log,.git\*"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#ElectronExe}"; Parameters: "."; WorkingDir: "{app}"; Comment: "NetShell"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#ElectronExe}"; Parameters: "."; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
; The bundle from ninite.com is the free installer: /silent, /allusers and /disableautoupdate are
; Ninite Pro switches, and handed to the free one it fetches its app list and then quits without
; installing anything. Started plainly it shows its own progress window and installs the bundle,
; and this entry waits for it, so the installer's page stays up until the programs are in.
; skipifdoesntexist covers the silent install and the failed download: there is nothing to run and
; nothing to complain about, so no message box stops the install for a file that was never fetched.
Filename: "{tmp}\{#NiniteExe}"; StatusMsg: "Installing the usual programs — this part takes a few minutes…"; Flags: waituntilterminated skipifdoesntexist; Tasks: essentials; Check: NiniteDownloaded
Filename: "{app}\{#ElectronExe}"; Parameters: "."; WorkingDir: "{app}"; Description: "Start {#AppName}"; Flags: nowait postinstall skipifsilent

[Code]
var
  NinitePage: TDownloadWizardPage;

procedure InitializeWizard;
begin
  NinitePage := CreateDownloadPage(
    'Getting the essentials ready',
    'NetShell downloads one Ninite installer, which then installs the programs it carries.',
    nil);
  NinitePage.ShowBaseNameInsteadOfUrl := True;
end;

function NiniteFile: String;
begin
  Result := ExpandConstant('{tmp}\{#NiniteExe}');
end;

{ A file is only treated as the Ninite installer when it really is one. The bundle address answers
  with a web page as well as with the program, and starting the page would fail with a "corrupted
  and unreadable" message box after everything else had already installed. Every Windows program
  starts with MZ and that page starts with "<!DOCTYPE", so the first two bytes tell them apart. }
function ValidNinite(const Path: String): Boolean;
var
  Head: AnsiString;
begin
  Result := False;
  if not FileExists(Path) then
    Exit;
  if not LoadStringFromFile(Path, Head) then
    Exit;
  Result := (Length(Head) >= 2) and (Head[1] = 'M') and (Head[2] = 'Z');
end;

{ Is there a Ninite installer to run? The download can be skipped or can fail, and then the
  essentials simply do not install. }
function NiniteDownloaded: Boolean;
begin
  Result := ValidNinite(NiniteFile);
end;

{ The bundle is fetched on the way from Ready to Install, so the wizard's own download page carries
  the progress bar. False means the wizard should not go on — the download was cancelled. }
function DownloadNinite: Boolean;
begin
  Result := True;
  NinitePage.Clear;
  { The bundle address shows the bundle; ninite.exe behind it is the installer that carries it.
    Ninite builds that installer per address, so its hash is not known here and the page verifies
    only that the whole file arrived — ValidNinite then checks that it is a program at all. }
  NinitePage.Add('{#NiniteUrl}ninite.exe', '{#NiniteExe}', '');
  NinitePage.Show;
  try
    try
      NinitePage.Download;
      { A bundle address that answers with a page rather than the program arrives as a small HTML
        file, which must never be started. Throw it away so the run below finds nothing to run. }
      if not ValidNinite(NiniteFile) then
      begin
        DeleteFile(NiniteFile);
        SuppressibleMsgBox(
          'Ninite answered with a web page instead of the installer, so the essentials were not'
          + ' downloaded. NetShell will install without them.' + #13#10 + #13#10
          + 'Run this installer again later to add them.', mbError, MB_OK, IDOK);
      end;
    except
      if NinitePage.AbortedByUser then
        Result := False
      else
        SuppressibleMsgBox(
          'The essentials could not be downloaded (' + GetExceptionMessage + '), so NetShell will install'
          + ' without them.' + #13#10 + #13#10 + 'Run this installer again on a PC with a connection to add them.',
          mbError, MB_OK, IDOK);
    end;
  finally
    NinitePage.Hide;
  end;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (CurPageID = wpReady) and WizardIsTaskSelected('essentials') then
    Result := DownloadNinite;
end;
