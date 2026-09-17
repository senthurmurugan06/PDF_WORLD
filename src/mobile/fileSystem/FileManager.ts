// ============================================================
// PDFWorld Mobile - File Manager
// ============================================================

import {
  FileSystemConfig,
  FilePickerOptions,
  ShareData,
  ClipboardData,
} from '../types';

export class FileManager {
  private config: FileSystemConfig;

  constructor(config?: Partial<FileSystemConfig>) {
    this.config = {
      enableNativePicker: true,
      enableDirectoryUpload: true,
      enableDragDrop: true,
      enableClipboard: true,
      enableShareAPI: true,
      maxFileSize: 100 * 1024 * 1024, // 100MB
      allowedTypes: [
        'application/pdf',
        'image/*',
        'text/*',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ],
      ...config,
    };
  }

  async openFilePicker(options?: FilePickerOptions): Promise<File[]> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = options?.multiple ?? true;
      input.accept = options?.accept?.join(',') || this.config.allowedTypes.join(',');

      if (options?.directory && this.config.enableDirectoryUpload) {
        (input as any).webkitdirectory = true;
      }

      input.onchange = () => {
        const files = Array.from(input.files || []);
        const validFiles = files.filter((file) => this.validateFile(file));
        resolve(validFiles);
      };

      input.onerror = () => reject(new Error('Failed to open file picker'));
      input.click();
    });
  }

  async openDirectoryPicker(): Promise<File[]> {
    return this.openFilePicker({ directory: true, multiple: true });
  }

  validateFile(file: File): boolean {
    if (file.size > this.config.maxFileSize) {
      console.warn(`File ${file.name} exceeds max size`);
      return false;
    }

    const isValidType = this.config.allowedTypes.some((type) => {
      if (type.endsWith('/*')) {
        const prefix = type.replace('/*', '');
        return file.type.startsWith(prefix);
      }
      return file.type === type;
    });

    if (!isValidType) {
      console.warn(`File type ${file.type} not allowed`);
      return false;
    }

    return true;
  }

  async readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  async readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    });
  }

  async readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async readFileAsBlob(file: File): Promise<Blob> {
    const arrayBuffer = await this.readFileAsArrayBuffer(file);
    return new Blob([arrayBuffer], { type: file.type });
  }

  downloadFile(data: Blob | ArrayBuffer, filename: string, mimeType?: string): void {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  async share(data: ShareData): Promise<boolean> {
    if (!this.config.enableShareAPI || !('share' in navigator)) {
      return false;
    }

    try {
      await navigator.share({
        title: data.title,
        text: data.text,
        url: data.url,
        files: data.files,
      });
      return true;
    } catch (error) {
      console.error('Share failed:', error);
      return false;
    }
  }

  canShare(): boolean {
    return this.config.enableShareAPI && 'share' in navigator;
  }

  canShareFiles(): boolean {
    return this.canShare() && navigator.canShare !== undefined;
  }

  async copyToClipboard(text: string): Promise<boolean> {
    if (!this.config.enableClipboard || !('clipboard' in navigator)) {
      return false;
    }

    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.error('Copy to clipboard failed:', error);
      return false;
    }
  }

  async readFromClipboard(): Promise<string> {
    if (!this.config.enableClipboard || !('clipboard' in navigator)) {
      return '';
    }

    try {
      return await navigator.clipboard.readText();
    } catch (error) {
      console.error('Read from clipboard failed:', error);
      return '';
    }
  }

  async getClipboardData(): Promise<ClipboardData> {
    if (!this.config.enableClipboard || !('clipboard' in navigator)) {
      return { types: [], files: [], text: '', html: '' };
    }

    try {
      const clipboardItems = await navigator.clipboard.read();
      const types: string[] = [];
      const files: File[] = [];
      let text = '';
      let html = '';

      for (const item of clipboardItems) {
        types.push(...item.types);

        if (item.types.includes('text/plain')) {
          const blob = await item.getType('text/plain');
          text = await blob.text();
        }

        if (item.types.includes('text/html')) {
          const blob = await item.getType('text/html');
          html = await blob.text();
        }

        for (const type of item.types) {
          if (type.startsWith('image/') || type.startsWith('application/')) {
            const blob = await item.getType(type);
            files.push(new File([blob], `clipboard-${Date.now()}`, { type }));
          }
        }
      }

      return { types, files, text, html };
    } catch (error) {
      console.error('Get clipboard data failed:', error);
      return { types: [], files: [], text: '', html: '' };
    }
  }

  async saveFile(file: File, _directory?: string): Promise<boolean> {
    if ('showSaveFilePicker' in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: file.name,
          types: [
            {
              description: file.type,
              accept: { [file.type]: ['.' + file.name.split('.').pop()] },
            },
          ],
        });

        const writable = await handle.createWritable();
        await writable.write(file);
        await writable.close();
        return true;
      } catch (error) {
        console.error('Save file failed:', error);
        return false;
      }
    }

    this.downloadFile(file, file.name, file.type);
    return true;
  }

  async saveDirectory(files: File[], _directoryName: string): Promise<boolean> {
    if ('showDirectoryPicker' in window) {
      try {
        const dirHandle = await (window as any).showDirectoryPicker({
          mode: 'readwrite',
        });

        for (const file of files) {
          const fileHandle = await dirHandle.getFileHandle(file.name, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(file);
          await writable.close();
        }

        return true;
      } catch (error) {
        console.error('Save directory failed:', error);
        return false;
      }
    }

    for (const file of files) {
      this.downloadFile(file, file.name, file.type);
    }

    return true;
  }

  createDragDropHandler(
    onFiles: (files: File[]) => void,
    options?: { accept?: string[]; multiple?: boolean }
  ): {
    onDragOver: (event: DragEvent) => void;
    onDragLeave: (event: DragEvent) => void;
    onDrop: (event: DragEvent) => void;
  } {
    return {
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        event.stopPropagation();
      },
      onDragLeave: (event: DragEvent) => {
        event.preventDefault();
        event.stopPropagation();
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        event.stopPropagation();

        const files = Array.from(event.dataTransfer?.files || []);
        const validFiles = files.filter((file) => this.validateFile(file));

        if (options?.multiple === false && validFiles.length > 1) {
          onFiles([validFiles[0]]);
        } else {
          onFiles(validFiles);
        }
      },
    };
  }

  getConfig(): FileSystemConfig {
    return { ...this.config };
  }

  setConfig(config: Partial<FileSystemConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

export const createFileManager = (config?: Partial<FileSystemConfig>): FileManager => {
  return new FileManager(config);
};

export const fileManager = createFileManager();
