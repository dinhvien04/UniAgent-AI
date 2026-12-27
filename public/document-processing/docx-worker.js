import {extractDocxXml,DocumentImportError} from './docx-zip.js';
self.onmessage=async event=>{
 try{const result=await extractDocxXml(new Uint8Array(event.data));self.postMessage({ok:true,...result});}
 catch(error){self.postMessage({ok:false,code:error instanceof DocumentImportError?error.code:'INVALID_DOCUMENT'});}
};
