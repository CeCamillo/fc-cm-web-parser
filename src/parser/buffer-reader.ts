export class BufferReader {
    private _buffer: Uint8Array;
    private _view: DataView;
    private _position: number;
    private _lastReadBytes: number;

    static bigSizeBytes(num: bigint): number {
        if (num < 0xfdn) return 1;
        if (num < 0x10000n) return 3;
        if (num < 0x100000000n) return 5;
        return 9;
    }

    constructor(arrayBuffer: ArrayBuffer | Uint8Array) {
        if (arrayBuffer instanceof Uint8Array) {
            this._buffer = arrayBuffer;
            this._view = new DataView(arrayBuffer.buffer.slice(
                arrayBuffer.byteOffset,
                arrayBuffer.byteOffset + arrayBuffer.byteLength
            ));
        } else {
            this._buffer = new Uint8Array(arrayBuffer);
            this._view = new DataView(arrayBuffer);
        }
        this._position = 0;
        this._lastReadBytes = 0;
    }

    get position(): number { return this._position; }
    set position(val: number) { this._position = val; }
    get eof(): boolean { return this._position >= this._buffer.length; }
    get buffer(): Uint8Array { return this._buffer; }
    get lastReadBytes(): number { return this._lastReadBytes; }

    readUInt8(): number { return this._readNumber(1, 'getUint8'); }
    readUInt16LE(): number { return this._readNumber(2, 'getUint16', true); }
    readUInt16BE(): number { return this._readNumber(2, 'getUint16', false); }
    readUInt32LE(): number { return this._readNumber(4, 'getUint32', true); }
    readUInt32BE(): number { return this._readNumber(4, 'getUint32', false); }
    readUInt64BE(): bigint { return this._readBigInt(8, false); }
    readUInt64LE(): bigint { return this._readBigInt(8, true); }
    readUIntLE(len: number): number { return this._readNumber(len, ('getUint' + (len * 8)) as any, true); }
    readUIntBE(len: number): number { return this._readNumber(len, ('getUint' + (len * 8)) as any, false); }

    readVarUint(): bigint {
        const size = this.readUInt8();
        if (size < 0xfd) return BigInt(size);
        if (size === 0xfd) return BigInt(this.readUInt16LE());
        if (size === 0xfe) return BigInt(this.readUInt32LE());
        return this.readUInt64LE();
    }

    readBigSize(): bigint {
        const size = this.readUInt8();
        if (size < 0xfd) return BigInt(size);
        if (size === 0xfd) return BigInt(this.readUInt16BE());
        if (size === 0xfe) return BigInt(this.readUInt32BE());
        return this.readUInt64BE();
    }

    readBytes(len: number): Uint8Array {
        const slice = this._buffer.slice(this._position, this._position + len);
        this._position += len;
        this._lastReadBytes = len;
        return slice;
    }

    peakBytes(len: number): Uint8Array {
        return this._buffer.slice(this._position, this._position + len);
    }

    readTUInt16(): number { return this._readTUInt(2) as number; }
    readTUInt32(): number { return this._readTUInt(4) as number; }
    readTUInt64(): bigint { return this._readTUInt(8, true) as bigint; }

    private _readNumber(len: number, method: 'getUint8' | 'getUint16' | 'getUint32', littleEndian: boolean = false): number {
        const result = this._view[method](this._position, littleEndian);
        this._position += len;
        this._lastReadBytes = len;
        return result;
    }

    private _readBigInt(len: number, littleEndian: boolean = false): bigint {
        let hex = Array.from(this.readBytes(len)).map(b => b.toString(16).padStart(2, '0')).join('');
        if (littleEndian) hex = hex.match(/../g)!.reverse().join('');
        return BigInt('0x' + hex);
    }

    private _readTUInt(maxLen: number, isBigInt: boolean = false): number | bigint {
        const size = Math.min(maxLen, this._buffer.length - this._position);
        if (size === 0) return isBigInt ? 0n : 0;
        return isBigInt ? this._readBigInt(size, false) : this._readNumber(size, ('getUint' + (size * 8)) as any, false);
    }
}
