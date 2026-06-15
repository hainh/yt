import { spawn } from "child_process";
import { existsSync } from "fs";
import { readdir } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';

const ytUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`

function findYtDlp(): string {
  const candidates = [
    join(homedir(), '.local', 'bin', 'yt-dlp'),
    '/usr/local/bin/yt-dlp',
    '/usr/bin/yt-dlp',
    'yt-dlp',
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return 'yt-dlp';
}

const ytDlp = findYtDlp();

export async function downloadVideo(id: string) {
  const { stdout } = await run(ytDlp, ['-j', ytUrl(id)]);
  const { duration, title, thumbnail } = JSON.parse(stdout);
  if (+duration > 600) {
    throw new Error('Video duration is too long');
  }

  let existingVideo = await getVideoById(id);
  
  if (!existingVideo) {
    await downloadVideoById(id);
    await new Promise(resolve => setTimeout(resolve, 500));
    existingVideo = await getVideoById(id);
  }
  const info = { duration: +duration, title, thumbnail, video: existingVideo };
  return info;
}

export async function downloadVideoById(id: string) {
  let existingVideo = await getVideoById(id);
  if (existingVideo) {
    return;
  }
  const output = `public/videos/${id}`;
  const url = ytUrl(id);
  console.log('downloading video', url, 'to', output);
  await run(ytDlp, ['-f', 'bestvideo[height<=360]+bestaudio/best[height<=360]', '-o', output, url], true);
}

async function getVideoById(id: string) {
  const files = await readdir(`public/videos`);
  const file = files.find(file => file.startsWith(id));
  if (!file) {
    return null;
  }
  return file;
}

function run(program: string, args: string[], log = false) {
  return new Promise<{ stderr: string, stdout: string }>((resolve, reject) => {
    const ffmpeg = spawn(program, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr_out = '';
    let stdout_out = '';
    ffmpeg.stdout.on('data', (data) => {
      stdout_out += data.toString();
      if (log) {
        process.stdout.write(data);
      }
    });
    ffmpeg.stderr.on('data', (data) => {
      stderr_out += data.toString();
      if (log) {
        process.stderr.write(data);
      }
    });
    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve({ stderr: stderr_out, stdout: stdout_out });
      } else {
        reject(new Error(`Error code ${code}\n` + stderr_out));
      }
    });
    ffmpeg.on('error', (err) => {
      reject(new Error(`Run error: ${program} ${args.join(' ')}\n${err.message}`));
    });
    console.log(program, args);
  });
}