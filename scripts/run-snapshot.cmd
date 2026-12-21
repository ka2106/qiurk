@echo off
cd /d "C:\Projects\qiurk-react"
if not exist reports mkdir reports
"C:\Program Files\nodejs\node.exe" scripts\snapshot-data.mjs >> reports\snapshot.log 2>&1
