import { BufferReader } from './buffer-reader';

export interface XmlData {
  database: {
    table: {
      $: {
        shortname: string;
        name: string;
      };
      fields: {
        field: {
          $: {
            shortname: string;
            name: string;
            type: string;
            rangelow?: string;
            key?: string;
          };
        }[];
      }[];
    }[];
  };
}

export interface ParsedXmlDb {
  tableNames: { [key: string]: string };
  fieldNames: { [key: string]: string };
  fieldRange: { [key: string]: number };
  pkeys: { [key: string]: string };
}

const helpers = {
  parseXmlDb: (xmlData: XmlData): ParsedXmlDb => {
    const tableNames: { [key: string]: string } = {};
    const fieldNames: { [key: string]: string } = {};
    const fieldRange: { [key: string]: number } = {};
    const pkeys: { [key: string]: string } = {};

    for (let i = 0; i < Object.keys(xmlData.database.table).length; i++) {
      let table = xmlData.database.table[i];
      tableNames[table.$.shortname] = table.$.name;

      for (let ii = 0; ii < table.fields[0]['field'].length; ii++) {
        let field = table.fields[0]['field'][ii];
        fieldNames[field.$.shortname] = field.$.name;

        if (field.$.type == 'DBOFIELDTYPE_INTEGER') {
          fieldRange[table.$.name + field.$.name] = parseInt(field.$.rangelow || '0');
        } else {
          fieldRange[table.$.name + field.$.name] = 0;
        }

        if ('key' in field.$ && field.$.key === 'True') {
          pkeys[table.$.name] = field.$.name;
        }
      }
    }

    return {
      tableNames,
      fieldNames,
      fieldRange,
      pkeys
    }
  },
  readNullbyteStr: (reader: BufferReader, length: number): string => {
    let start = reader.position;
    // Find null byte or end of length
    let end = start + length;
    const buffer = reader.buffer;
    for (let i = start; i < start + length; i++) {
      if (buffer[i] === 0) {
        end = i;
        break;
      }
    }

    let output = new TextDecoder().decode(reader.buffer.slice(start, end));
    reader.position = start + length;

    let badCharacters = [
      '"',
      ',',
      '\x07', // \a
      '\b',
      '\f',
      '\r',
      '\t',
    ];

    for (let i = 0; i < badCharacters.length; i++) {
      output = output.split(badCharacters[i]).join('');
    }

    return output.replace('\n', '\\n');
  }
}

export default helpers;
