import { defineConfig } from 'vite';
export default defineConfig({root:'dashboard',build:{outDir:'../dist/dashboard',emptyOutDir:true},server:{host:'127.0.0.1',proxy:{'/api':'http://127.0.0.1:4310'}}});
