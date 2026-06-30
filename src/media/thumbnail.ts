import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export async function generateThumbnail(input: {
  sourcePath: string;
  targetPath: string;
  maxEdge?: number;
}) {
  await fs.mkdir(path.dirname(input.targetPath), { recursive: true });

  await sharp(input.sourcePath, { animated: false })
    .rotate()
    .resize({
      width: input.maxEdge ?? 420,
      height: input.maxEdge ?? 420,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toFile(input.targetPath);

  return input.targetPath;
}
