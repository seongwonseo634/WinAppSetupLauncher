// Browser-safe Windows PE (.exe) Resource (.rsrc) Icon & Installer Engine Extractor

interface PeSectionInfo {
  virtualAddress: number;
  virtualSize: number;
  rawOffset: number;
  rawSize: number;
}

interface ParsedPeHeader {
  sections: PeSectionInfo[];
  rsrcRva: number;
  rsrcSize: number;
  rsrcSection: PeSectionInfo | null;
}

interface ResourceLeaf {
  id: number | null;
  name: string | null;
  dataRva: number;
  dataSize: number;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parsePeHeader(view: DataView): ParsedPeHeader | null {
  if (view.byteLength < 64) return null;
  if (view.getUint16(0, true) !== 0x5a4d) return null; // 'MZ'
  const peOffset = view.getUint32(0x3c, true);
  if (peOffset < 64 || peOffset + 24 > view.byteLength) return null;
  if (view.getUint32(peOffset, true) !== 0x00004550) return null; // 'PE\0\0'

  const numSections = view.getUint16(peOffset + 6, true);
  const optHeaderSize = view.getUint16(peOffset + 20, true);
  const optStart = peOffset + 24;
  if (optStart + optHeaderSize > view.byteLength || numSections === 0 || numSections > 96) {
    return null;
  }

  const magic = view.getUint16(optStart, true);
  let dataDirOffset = -1;
  let numDataDirs = 0;
  if (magic === 0x10b && optHeaderSize >= 120) {
    numDataDirs = view.getUint32(optStart + 92, true);
    dataDirOffset = optStart + 96;
  } else if (magic === 0x20b && optHeaderSize >= 136) {
    numDataDirs = view.getUint32(optStart + 108, true);
    dataDirOffset = optStart + 112;
  }
  if (dataDirOffset < 0 || numDataDirs <= 2) return null;

  const rsrcRva = view.getUint32(dataDirOffset + 2 * 8, true);
  const rsrcSize = view.getUint32(dataDirOffset + 2 * 8 + 4, true);
  if (!rsrcRva || !rsrcSize) return null;

  const secStart = optStart + optHeaderSize;
  const sections: PeSectionInfo[] = [];
  for (let i = 0; i < numSections; i++) {
    const off = secStart + i * 40;
    if (off + 40 > view.byteLength) break;
    sections.push({
      virtualSize: view.getUint32(off + 8, true),
      virtualAddress: view.getUint32(off + 12, true),
      rawSize: view.getUint32(off + 16, true),
      rawOffset: view.getUint32(off + 20, true),
    });
  }

  const rsrcSection =
    sections.find((s) => {
      const span = Math.max(s.virtualSize, s.rawSize);
      return rsrcRva >= s.virtualAddress && rsrcRva < s.virtualAddress + span;
    }) ?? null;

  return { sections, rsrcRva, rsrcSize, rsrcSection };
}

function rvaToSliceOffset(
  rva: number,
  sections: PeSectionInfo[],
  sliceRawBase: number
): number {
  for (const sec of sections) {
    const span = Math.max(sec.virtualSize, sec.rawSize);
    if (rva >= sec.virtualAddress && rva < sec.virtualAddress + span) {
      return sec.rawOffset + (rva - sec.virtualAddress) - sliceRawBase;
    }
  }
  return -1;
}

function readResourceEntries(
  view: DataView,
  rsrcOffsetInView: number,
  dirRelOffset: number
): Array<{ isName: boolean; id: number; nameStr: string | null; isDir: boolean; childOffset: number }> {
  const base = rsrcOffsetInView + dirRelOffset;
  if (base < 0 || base + 16 > view.byteLength) return [];
  const namedCount = view.getUint16(base + 12, true);
  const idCount = view.getUint16(base + 14, true);
  const total = namedCount + idCount;
  if (total <= 0 || total > 1024) return [];

  const result: Array<{
    isName: boolean;
    id: number;
    nameStr: string | null;
    isDir: boolean;
    childOffset: number;
  }> = [];

  for (let i = 0; i < total; i++) {
    const entOff = base + 16 + i * 8;
    if (entOff + 8 > view.byteLength) break;
    const nameOrId = view.getUint32(entOff, true);
    const offsetToData = view.getUint32(entOff + 4, true);
    const isName = (nameOrId & 0x80000000) !== 0;
    const isDir = (offsetToData & 0x80000000) !== 0;
    const childOffset = offsetToData & 0x7fffffff;

    let nameStr: string | null = null;
    if (isName) {
      const strRel = nameOrId & 0x7fffffff;
      const strPos = rsrcOffsetInView + strRel;
      if (strPos >= 0 && strPos + 2 <= view.byteLength) {
        const len = Math.min(64, view.getUint16(strPos, true));
        let s = '';
        for (let k = 0; k < len && strPos + 2 + k * 2 + 2 <= view.byteLength; k++) {
          s += String.fromCharCode(view.getUint16(strPos + 2 + k * 2, true));
        }
        nameStr = s;
      }
    }

    result.push({
      isName,
      id: isName ? -1 : nameOrId,
      nameStr,
      isDir,
      childOffset,
    });
  }
  return result;
}

function collectLeavesForType(
  view: DataView,
  rsrcOffsetInView: number,
  typeDirRelOffset: number
): ResourceLeaf[] {
  const leaves: ResourceLeaf[] = [];
  const nameEntries = readResourceEntries(view, rsrcOffsetInView, typeDirRelOffset);
  for (const nameEnt of nameEntries) {
    if (!nameEnt.isDir) continue;
    const langEntries = readResourceEntries(view, rsrcOffsetInView, nameEnt.childOffset);
    for (const langEnt of langEntries) {
      if (langEnt.isDir) continue;
      const dataEntryPos = rsrcOffsetInView + langEnt.childOffset;
      if (dataEntryPos < 0 || dataEntryPos + 16 > view.byteLength) continue;
      const dataRva = view.getUint32(dataEntryPos, true);
      const dataSize = view.getUint32(dataEntryPos + 4, true);
      if (dataRva > 0 && dataSize > 0) {
        leaves.push({
          id: nameEnt.isName ? null : nameEnt.id,
          name: nameEnt.nameStr,
          dataRva,
          dataSize,
        });
        break; // first language entry is sufficient
      }
    }
  }
  return leaves;
}

function extractIconFromRsrcSlice(
  rsrcView: DataView,
  rsrcOffsetInView: number,
  sections: PeSectionInfo[],
  sliceRawBase: number
): string | null {
  const rootTypes = readResourceEntries(rsrcView, rsrcOffsetInView, 0);
  const rtGroupIcon = rootTypes.find((e) => !e.isName && e.id === 14 && e.isDir);
  const rtIcon = rootTypes.find((e) => !e.isName && e.id === 3 && e.isDir);
  if (!rtIcon) return null;

  const iconLeaves = collectLeavesForType(rsrcView, rsrcOffsetInView, rtIcon.childOffset);
  if (iconLeaves.length === 0) return null;

  const iconById = new Map<number, ResourceLeaf>();
  for (const leaf of iconLeaves) {
    if (leaf.id !== null && !iconById.has(leaf.id)) {
      iconById.set(leaf.id, leaf);
    }
  }

  interface CandidateIcon {
    width: number;
    height: number;
    colorCount: number;
    planes: number;
    bitCount: number;
    leaf: ResourceLeaf;
    score: number;
  }
  const candidates: CandidateIcon[] = [];

  if (rtGroupIcon) {
    const groupLeaves = collectLeavesForType(
      rsrcView,
      rsrcOffsetInView,
      rtGroupIcon.childOffset
    );
    for (const grp of groupLeaves) {
      const grpOff = rvaToSliceOffset(grp.dataRva, sections, sliceRawBase);
      if (grpOff < 0 || grpOff + 6 > rsrcView.byteLength) continue;
      const idType = rsrcView.getUint16(grpOff + 2, true);
      const idCount = Math.min(64, rsrcView.getUint16(grpOff + 4, true));
      if (idType !== 1 || idCount <= 0) continue;

      for (let idx = 0; idx < idCount; idx++) {
        const entPos = grpOff + 6 + idx * 14;
        if (entPos + 14 > rsrcView.byteLength) break;
        const rawW = rsrcView.getUint8(entPos);
        const rawH = rsrcView.getUint8(entPos + 1);
        const colorCount = rsrcView.getUint8(entPos + 2);
        const planes = rsrcView.getUint16(entPos + 4, true) || 1;
        const bitCount = rsrcView.getUint16(entPos + 6, true) || 32;
        const bytesInRes = rsrcView.getUint32(entPos + 8, true);
        const nID = rsrcView.getUint16(entPos + 12, true);
        const leaf = iconById.get(nID);
        if (!leaf || bytesInRes <= 0 || leaf.dataSize > 96 * 1024) continue;

        const w = rawW === 0 ? 256 : rawW;
        const h = rawH === 0 ? 256 : rawH;
        let score = bitCount * 4;
        if (w === 32 || w === 48) score += 200;
        else if (w === 64) score += 160;
        else if (w === 24) score += 130;
        else if (w === 16) score += 80;
        else if (w === 256) score += 60;
        if (leaf.dataSize > 32 * 1024) score -= 90;

        candidates.push({ width: w, height: h, colorCount, planes, bitCount, leaf, score });
      }
      if (candidates.length > 0) break;
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  let chosenLeaf: ResourceLeaf | null = null;
  let chosenMeta = { width: 32, height: 32, colorCount: 0, planes: 1, bitCount: 32 };
  if (candidates.length > 0) {
    chosenLeaf = candidates[0].leaf;
    chosenMeta = candidates[0];
  } else {
    const smallLeaf =
      iconLeaves.find((l) => l.dataSize <= 48 * 1024) ?? iconLeaves[0];
    chosenLeaf = smallLeaf;
  }

  if (!chosenLeaf) return null;
  const iconSliceOff = rvaToSliceOffset(chosenLeaf.dataRva, sections, sliceRawBase);
  if (iconSliceOff < 0 || iconSliceOff + chosenLeaf.dataSize > rsrcView.byteLength) {
    return null;
  }

  const rawBytes = new Uint8Array(
    rsrcView.buffer,
    rsrcView.byteOffset + iconSliceOff,
    chosenLeaf.dataSize
  );

  // PNG-compressed icon payload (Vista+)
  if (
    rawBytes.length >= 8 &&
    rawBytes[0] === 0x89 &&
    rawBytes[1] === 0x50 &&
    rawBytes[2] === 0x4e &&
    rawBytes[3] === 0x47
  ) {
    return `data:image/png;base64,${uint8ToBase64(rawBytes)}`;
  }

  // Standard DIB icon payload -> wrap with 22-byte .ICO header
  if (rawBytes.length >= 40) {
    const dibView = new DataView(rawBytes.buffer, rawBytes.byteOffset, 40);
    const biSize = dibView.getUint32(0, true);
    if (biSize >= 40) {
      const dibW = Math.max(1, Math.min(256, dibView.getInt32(4, true)));
      const dibH = Math.max(1, Math.min(256, Math.abs(dibView.getInt32(8, true)) / 2));
      const dibBpp = dibView.getUint16(14, true) || chosenMeta.bitCount;

      const icoBytes = new Uint8Array(22 + rawBytes.length);
      const icoView = new DataView(icoBytes.buffer);
      // ICONDIR
      icoView.setUint16(0, 0, true); // reserved
      icoView.setUint16(2, 1, true); // type = 1 (icon)
      icoView.setUint16(4, 1, true); // count = 1
      // ICONDIRENTRY
      icoView.setUint8(6, dibW >= 256 ? 0 : dibW);
      icoView.setUint8(7, dibH >= 256 ? 0 : dibH);
      icoView.setUint8(8, dibBpp < 8 ? chosenMeta.colorCount : 0);
      icoView.setUint8(9, 0);
      icoView.setUint16(10, chosenMeta.planes || 1, true);
      icoView.setUint16(12, dibBpp, true);
      icoView.setUint32(14, rawBytes.length, true);
      icoView.setUint32(18, 22, true);
      icoBytes.set(rawBytes, 22);
      return `data:image/x-icon;base64,${uint8ToBase64(icoBytes)}`;
    }
  }

  return null;
}

export function extractExeIconDataUrl(buffer: ArrayBuffer): string | null {
  try {
    const view = new DataView(buffer);
    const parsed = parsePeHeader(view);
    if (!parsed) return null;
    const rsrcOff = rvaToSliceOffset(parsed.rsrcRva, parsed.sections, 0);
    if (rsrcOff < 0 || rsrcOff >= view.byteLength) return null;
    return extractIconFromRsrcSlice(view, rsrcOff, parsed.sections, 0);
  } catch {
    return null;
  }
}

export async function extractIconFromFile(file: File): Promise<string | null> {
  try {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.ico') && file.size > 0 && file.size <= 128 * 1024) {
      const buf = await file.arrayBuffer();
      return `data:image/x-icon;base64,${uint8ToBase64(new Uint8Array(buf))}`;
    }
    if (!lower.endsWith('.exe')) return null;

    // Read only PE headers first (4 KB) so multi-GB setup executables extract instantaneously
    const hdrSlice = await file.slice(0, Math.min(file.size, 8192)).arrayBuffer();
    const hdrView = new DataView(hdrSlice);
    const parsed = parsePeHeader(hdrView);
    if (!parsed || !parsed.rsrcSection) return null;

    const sec = parsed.rsrcSection;
    const sliceRawBase = sec.rawOffset;
    const sliceLen = Math.min(
      Math.max(sec.rawSize, parsed.rsrcSize),
      4 * 1024 * 1024,
      Math.max(0, file.size - sliceRawBase)
    );
    if (sliceLen <= 0) return null;

    const rsrcBuf = await file
      .slice(sliceRawBase, sliceRawBase + sliceLen)
      .arrayBuffer();
    const rsrcView = new DataView(rsrcBuf);
    const rsrcOffsetInView = rvaToSliceOffset(
      parsed.rsrcRva,
      parsed.sections,
      sliceRawBase
    );
    if (rsrcOffsetInView < 0 || rsrcOffsetInView >= rsrcView.byteLength) return null;

    return extractIconFromRsrcSlice(
      rsrcView,
      rsrcOffsetInView,
      parsed.sections,
      sliceRawBase
    );
  } catch {
    return null;
  }
}
