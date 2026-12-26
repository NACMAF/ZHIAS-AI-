require('dotenv').config();
const express=require('express');
const multer=require('multer');
const OpenAI=require('openai');
const path=require('path');
const app=express();
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024}});
app.use(express.json({limit:'2mb'}));
app.use(express.static(path.join(__dirname,'public')));
const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
app.get('/api/health',(req,res)=>res.json({ok:true,service:'Zhias AI 2.0'}));

app.post('/api/chat',upload.single('image'),async(req,res)=>{
 try{
  if(!process.env.OPENAI_API_KEY)return res.status(500).json({error:'OPENAI_API_KEY belum diatur di file .env'});
  const message=(req.body.message||'').trim();
  const systemPrompt=(req.body.systemPrompt||'Kamu adalah Zhias AI, asisten yang ramah dan jujur.').slice(0,8000);
  if(!message&&!req.file)return res.status(400).json({error:'Pesan atau foto harus diisi.'});
  const content=[];
  if(message)content.push({type:'input_text',text:message});
  if(req.file){
   if(!req.file.mimetype.startsWith('image/'))return res.status(400).json({error:'File harus berupa gambar.'});
   const dataUrl=`data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
   content.push({type:'input_image',image_url:dataUrl,detail:'auto'});
  }
  const response=await client.responses.create({
   model:process.env.OPENAI_MODEL||'gpt-4.1-mini',
   instructions:systemPrompt,
   input:[{role:'user',content}]
  });
  res.json({reply:response.output_text||'Maaf, belum ada jawaban.'});
 }catch(e){console.error(e);res.status(500).json({error:e.message||'Kesalahan server'});}
});

app.post('/api/generate-image',async(req,res)=>{
 try{
  if(!process.env.OPENAI_API_KEY)return res.status(500).json({error:'OPENAI_API_KEY belum diatur di file .env'});
  const prompt=(req.body.prompt||'').trim();
  if(!prompt)return res.status(400).json({error:'Deskripsi gambar masih kosong.'});
  if(prompt.length>4000)return res.status(400).json({error:'Deskripsi terlalu panjang (maksimal 4000 karakter).'});
  const result=await client.images.generate({
   model:process.env.IMAGE_MODEL||'gpt-image-1',
   prompt,
   size:'1024x1024'
  });
  const image=result.data?.[0]?.b64_json;
  if(!image)throw new Error('API tidak mengembalikan gambar.');
  res.json({image});
 }catch(e){console.error(e);res.status(500).json({error:e.message||'Gagal membuat gambar'});}
});

const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`Zhias AI berjalan di http://localhost:${port}`));
