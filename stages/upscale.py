"""Upscale a finished 1080x1920 render to 2160x3840 for 4K delivery.
Lanczos 2x + gentle unsharp (restores edge crispness on lines/captions) + film-grain-free high-bitrate x264.
Usage: python3 stages/upscale.py in.mp4 out_4k.mp4"""
import subprocess, sys
def upscale(src, dst):
    vf = 'scale=2160:3840:flags=lanczos+accurate_rnd+full_chroma_int,unsharp=5:5:0.6:5:5:0.0,format=yuv420p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-profile:v', 'high', '-level', '5.2',
                    '-x264-params', 'aq-mode=3', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', dst], check=True)
    return dst
if __name__ == '__main__':
    print(upscale(sys.argv[1], sys.argv[2]))
