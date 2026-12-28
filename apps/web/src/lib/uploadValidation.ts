import { UPLOAD_RULES, UploadCategoryKey, validateUploadMeta } from '@isp/shared';

export { UPLOAD_RULES };
export type { UploadCategoryKey };

export function validateSelectedFile(
  category: UploadCategoryKey,
  file: File
): string | null {
  const result = validateUploadMeta(category, {
    name: file.name,
    type: file.type,
    size: file.size
  });
  return result.ok ? null : result.message;
}
