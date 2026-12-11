"""Create the 1:57 judge cut from the extended narrated walkthrough."""
import os
import subprocess
from pathlib import Path

demo = Path(__file__).resolve().parents[1]
subprocess.run([
    os.environ.get('FFMPEG', 'ffmpeg'), '-y', '-hide_banner',
    '-ss', '10.9', '-t', '130.75', '-i', str(demo / 'tracemind-demo.mp4'),
    '-vf', 'setpts=PTS/1.12', '-af', 'atempo=1.12',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '19',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', str(demo / 'tracemind-submission.mp4'),
], check=True)
