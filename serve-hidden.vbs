' Starts serve.bat without a visible window (used by setup-server.bat for automatic start).
Set fso = CreateObject("Scripting.FileSystemObject")
d = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = d
sh.Run "cmd /c """ & d & "\serve.bat""", 0, False
