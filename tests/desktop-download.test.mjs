import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {desktopInstallerPayload} from '../src/lib/desktop-download.ts'

test('installer download pins the filename, size and checksum and refuses wrong versions or tampering',async()=>{
  const filename='Lumyn-Setup-0.1.0.exe'
  const bytes=Buffer.from('MZ-test-installer'),metadata={version:'0.1.0',filename,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}
    const result=desktopInstallerPayload(bytes,metadata,'0.1.0')
    assert.deepEqual(result.bytes,bytes);assert.equal(result.headers['Content-Length'],String(bytes.length));assert.equal(result.headers['X-Installer-Size'],String(bytes.length));assert.match(result.headers['Content-Disposition'],/attachment/)
    assert.equal(desktopInstallerPayload(bytes,metadata,'9.9.9'),null)
    assert.equal(desktopInstallerPayload(Buffer.from('MZ-evil-installer'),metadata,'0.1.0'),null)
    assert.equal(desktopInstallerPayload(bytes,{...metadata,filename:'../private.key'},null),null)
})
