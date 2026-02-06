import { spawn } from "child_process";
import { existsSync } from "fs";

export async function downloadVideo(url: string, id: string) {
  const { stdout } = await run('yt-dlp', ['-j', '--no-simulate', url]);
  const { duration, title, thumbnail } = JSON.parse(stdout);
  const info = { duration, title, thumbnail };
  if (info.duration > 600) {
    throw new Error('Video duration is too long');
  }
  const output = `public/videos/${id}`;
  if (existsSync(output)) {
    return info;
  }
  // await run('yt-dlp', ['-f', 'bestvideo[height=360]+bestaudio/best[height=360]', '-o', output, url]);
  return info;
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