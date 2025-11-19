import { BufferReader } from '@/parser/buffer-reader';
import xml2js from 'xml2js';
import helpers, { ParsedXmlDb, XmlData } from '@/parser/helpers'

const databaseHeader = '\x44\x42\x00\x08\x00\x00\x00\x00';

interface ExtractedData {
  [tableName: string]: any[];
}

const parser = {
  unpackDbs: async (binaryData: Uint8Array): Promise<Uint8Array[]> => {
    // Convert Uint8Array to string for indexOf (this is inefficient but matches original logic structure)
    // A better way would be to search in the buffer directly, but for now let's stick to logic.
    // Actually, indexOf on Uint8Array is not standard in older environments, but let's assume we can use a helper or just loop.
    // The original code used `binaryData.indexOf(databaseHeader)`. If binaryData was a string, that works.
    // If it was a Buffer (Node.js), it works.
    // In browser, `binaryData` coming from FileReader is ArrayBuffer, then wrapped in BufferReader.
    // But here `unpackDbs` takes `binaryData`.

    // Let's assume binaryData is a Buffer or Uint8Array.
    // We need to find the header.

    const headerBytes = new TextEncoder().encode(databaseHeader);

    const findIndex = (data: Uint8Array, pattern: Uint8Array, fromIndex: number = 0): number => {
      for (let i = fromIndex; i <= data.length - pattern.length; i++) {
        let match = true;
        for (let j = 0; j < pattern.length; j++) {
          if (data[i + j] !== pattern[j]) {
            match = false;
            break;
          }
        }
        if (match) return i;
      }
      return -1;
    };

    let offset = findIndex(binaryData, headerBytes);

    let reader = new BufferReader(binaryData);

    // Signature not found
    if (offset < 0) {
      return []; // Return empty array instead of false for type safety
    }

    // Back to the start
    reader.position = 0;

    // Databases
    let DBs: Uint8Array[] = [];
    let dbSize: number, endOfData: number;

    while (offset >= 0) {
      reader.position = offset + databaseHeader.length;
      dbSize = reader.readUInt32LE();

      reader.position = offset;
      endOfData = offset + dbSize;

      DBs.push(reader.readBytes(dbSize));

      offset = findIndex(binaryData, headerBytes, endOfData);
    }

    return DBs;
  },

  readDb: async (binaryData: Uint8Array, xmlFile: string): Promise<ExtractedData> => {
    let xmlData: XmlData = await xml2js.parseStringPromise(xmlFile);
    let parsedXmlData: ParsedXmlDb = helpers.parseXmlDb(xmlData);

    const headerBytes = new TextEncoder().encode(databaseHeader);
    const findIndex = (data: Uint8Array, pattern: Uint8Array, fromIndex: number = 0): number => {
      for (let i = fromIndex; i <= data.length - pattern.length; i++) {
        let match = true;
        for (let j = 0; j < pattern.length; j++) {
          if (data[i + j] !== pattern[j]) {
            match = false;
            break;
          }
        }
        if (match) return i;
      }
      return -1;
    };

    let offset = findIndex(binaryData, headerBytes);

    let reader = new BufferReader(binaryData);

    reader.readBytes(offset);
    reader.readBytes(databaseHeader.length);

    let dbSize = reader.readUInt32LE();

    if (dbSize != reader.buffer.length) {
      throw new Error('Invalid database size');
    }

    reader.readBytes(4); //Skip

    let tableCount = reader.readUInt32LE();

    reader.readBytes(4); //Skip

    let tableNames: string[] = [];
    let tableOffsets: number[] = [];

    for (let i = 0; i < tableCount; i++) {
      tableNames.push(helpers.readNullbyteStr(reader, 4)); // Assuming readBytes(4).toString() meant reading a 4-byte string
      tableOffsets.push(reader.readUInt32LE());
    }

    reader.readBytes(4); //Skip

    let tablesStartOffset = reader.position;

    let allShortNames: string[][] = [];
    let extractedData: ExtractedData = {};
    let tableName: string, recordSize: number, validRecordsCount: number, fieldsCount: number, fieldType: number;
    // let tmpFieldTypes, tmpBitOffsets, tmpShortNames, tmpBitDepth, strFieldIndex, sortedBitOffsets;
    // let keys, fieldTypes, bitOffsets, shortNames, bitDepth;

    for (let i = 0; i < tableCount; i++) {
      tableName = parsedXmlData.tableNames[tableNames[i]];

      if (typeof tableName == 'undefined') {
        continue;
      }

      reader.position = tablesStartOffset;

      reader.readBytes(tableOffsets[i]); //Skip
      reader.readBytes(4); //Skip
      recordSize = reader.readUInt32LE();
      reader.readBytes(10); //Skip
      validRecordsCount = reader.readUInt16LE();
      reader.readBytes(4); //Skip
      fieldsCount = reader.readUInt8();
      reader.readBytes(11); //Skip

      if (validRecordsCount <= 0) {
        continue;
      }

      // Temporary (not sorted)
      const tmpFieldTypes: number[] = []
      const tmpBitOffsets: number[] = []
      const tmpShortNames: string[] = []
      const tmpBitDepth: number[] = []
      const strFieldIndex: number[] = []

      for (let ii = 0; ii < fieldsCount; ii++) {
        fieldType = reader.readUInt32LE();

        tmpFieldTypes.push(fieldType);
        tmpBitOffsets.push(reader.readUInt32LE());
        tmpShortNames.push(helpers.readNullbyteStr(reader, 4));
        tmpBitDepth.push(reader.readUInt32LE());

        // String
        if (fieldType == 0) {
          strFieldIndex.push(ii);
        }
      }

      const sortedBitOffsets = Object.keys(tmpBitOffsets).sort((a: any, b: any) => {
        return tmpBitOffsets[a] - tmpBitOffsets[b];
      });

      const keys: string[] = [];

      const fieldTypes: number[] = [];
      const bitOffsets: number[] = [];
      const shortNames: string[] = [];
      const bitDepth: number[] = [];

      for (let ii = 0; ii < fieldsCount; ii++) {
        let offset = parseInt(sortedBitOffsets[ii]);
        fieldTypes.push(tmpFieldTypes[offset]);
        bitOffsets.push(tmpBitOffsets[offset]);
        shortNames.push(tmpShortNames[offset]);
        bitDepth.push(tmpBitDepth[offset]);

        let header = parsedXmlData.fieldNames[shortNames[ii]];
        if (typeof header != 'undefined') {
          keys.push(header);
        }
        allShortNames.push(shortNames);
      }

      let newContent: any[] = [];

      for (let ii = 0; ii < validRecordsCount; ii++) {
        let record: any = {};
        let tmpByte = 0;
        let currentBitPos = 0;
        let currentPosition = reader.position;

        for (let iii = 0; iii < fieldsCount; iii++) {
          let fieldType = fieldTypes[iii];
          let value: any = '';

          switch (fieldType) {
            case 0: // string
              tmpByte = 0;
              currentBitPos = 0;

              reader.position = currentPosition + (bitOffsets[iii] >> 3);
              value = helpers.readNullbyteStr(reader, bitDepth[iii] >> 3);
              break;
            case 3: // int
              let val = 0;
              let startBit = 0;

              let depth = bitDepth[iii];

              if (currentBitPos != 0) {
                startBit = 8 - currentBitPos;
                val = tmpByte >> currentBitPos;
              }

              while (startBit < depth) {
                tmpByte = reader.readUInt8();
                val += tmpByte << startBit;
                startBit += 8;
              }

              // Remember bit position for next iteration
              currentBitPos = (depth + 8 - startBit & 7);
              val &= (1 << depth) - 1;

              // Add rangeLow to the value
              const rangeLowKey = parsedXmlData.tableNames[tableNames[i]] + parsedXmlData.fieldNames[shortNames[iii]];
              value = val + parsedXmlData.fieldRange[rangeLowKey];
              break;
            case 4: // float
              reader.position = currentPosition + (bitOffsets[iii] >> 3);
              value = reader.readUInt32LE();
              break;
            default:
              break;
          }
          record[keys[Object.keys(record).length]] = value;
        }
        reader.position = currentPosition + recordSize;
        newContent.push(record);
      }
      extractedData[tableName] = newContent;
    }
    return extractedData;
  },

  parseSave: async (binaryData: Uint8Array, xmlFile: string): Promise<ExtractedData[]> => {
    const dbs = await parser.unpackDbs(binaryData)

    return Promise.all(dbs.map(db => {
      return parser.readDb(db, xmlFile);
    }))
  }
}

export default parser
