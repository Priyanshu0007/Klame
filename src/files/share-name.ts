const MAX_CHARACTERS = 80;

/** The name other apps see, since the stored file is named after its id. */
export function shareName(name: string, file: string) {
  const extension = file.slice(file.lastIndexOf('.'));
  const safe = name
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/^[.\s]+|[.\s]+$/g, '');
  return `${[...safe].slice(0, MAX_CHARACTERS).join('') || 'Document'}${extension}`;
}
