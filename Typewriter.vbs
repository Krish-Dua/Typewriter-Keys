Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
jsPath = fso.BuildPath(dir, "main.js")
localNode = fso.BuildPath(dir, "node.exe")
stopped = False

Set procs = GetObject("winmgmts:\\.\root\cimv2").ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name='node.exe'")
For Each p In procs
    If InStr(1, "" & p.CommandLine, jsPath, 1) > 0 Then
        p.Terminate
        stopped = True
    End If
Next

If Not stopped Then
    sh.CurrentDirectory = dir
    If fso.FileExists(localNode) Then
        nodeCmd = """" & localNode & """"
    Else
        nodeCmd = "node"
    End If
    sh.Run nodeCmd & " """ & jsPath & """", 0, False
End If
