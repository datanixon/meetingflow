<#
.SYNOPSIS
  Transcribe an audio file to a speaker-labeled .srt with WhisperX, ready to drop
  on MeetingFlow's File intake.

.DESCRIPTION
  WhisperX runs fully offline (after first model download). Diarization needs a
  free HuggingFace token (read) with the speaker-diarization-community-1 model
  agreement accepted. Output .srt uses [SPEAKER_00] labels — rename them to real
  names in MeetingFlow's Speaker Review step.

.EXAMPLE
  $env:HF_TOKEN = "hf_xxx"
  ./samples/transcribe.ps1 -Audio ./samples/q3-roadmap-sync.wav

.EXAMPLE
  ./samples/transcribe.ps1 -Audio meeting.m4a -Model medium -MaxSpeakers 4
#>
param(
  [Parameter(Mandatory = $true)] [string] $Audio,
  [string] $OutDir = "samples",
  [string] $Model = "small",        # tiny|base|small|medium|large-v2|large-v3
  [int]    $MinSpeakers = 2,
  [int]    $MaxSpeakers = 3,
  [string] $HfToken = $env:HF_TOKEN
)

if (-not (Get-Command whisperx -ErrorAction SilentlyContinue)) {
  Write-Error "whisperx not found. Install: pip install whisperx  (and ffmpeg on PATH)."
  exit 1
}
if (-not (Test-Path $Audio)) { Write-Error "Audio file not found: $Audio"; exit 1 }
if (-not $HfToken) {
  Write-Error "No HF token. Set `$env:HF_TOKEN or pass -HfToken. Get one (free, read) at https://huggingface.co/settings/tokens and accept the speaker-diarization-community-1 model agreement."
  exit 1
}

Write-Host "Transcribing $Audio (model=$Model, speakers=$MinSpeakers..$MaxSpeakers)..." -ForegroundColor Cyan

whisperx $Audio `
  --model $Model `
  --diarize --hf_token $HfToken `
  --min_speakers $MinSpeakers --max_speakers $MaxSpeakers `
  --compute_type int8 --device cpu `
  --output_format srt --output_dir $OutDir

if ($LASTEXITCODE -ne 0) { Write-Error "whisperx failed (exit $LASTEXITCODE)."; exit $LASTEXITCODE }

$srt = Join-Path $OutDir ([IO.Path]::GetFileNameWithoutExtension($Audio) + ".srt")
Write-Host "`nDone -> $srt" -ForegroundColor Green
Write-Host "Drop it on MeetingFlow File mode, then rename SPEAKER_00/01 in Speaker Review." -ForegroundColor Green
