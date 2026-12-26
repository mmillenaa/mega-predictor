import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf-8");

test("PDF de qualquer aba reutiliza o cabeçalho com a consulta real e o endereço do site",()=>{
  const html=read("index.html"), styles=read("src/print.css"), organizer=read("src/organizer.css");
  const header=html.match(/<header class="wrap masthead">[\s\S]*?<\/header>/)?.[0];
  assert.ok(header);
  for(const id of ["last-contest","last-check","status"]){
    assert.match(header,new RegExp('id="'+id+'"'));
    assert.equal(html.match(new RegExp('id="'+id+'"',"g")).length,1);
  }
  assert.match(header,/class="pdf-mascot pdf-only" src="\.\/assets\/readme\/jacare-dados\.png"/);
  assert.match(header,/class="pdf-link pdf-only" href="https:\/\/mmillenaa\.github\.io\/mega-predictor\//);
  assert.doesNotMatch(html,/class="print-header"/);
  assert.match(html,/href="\.\/src\/print\.css\?v=/);
  assert.match(styles,/@media print\s*\{/);
  assert.match(styles,/body \.masthead\s*\{\s*display: block !important/);
  assert.match(styles,/body \.masthead \.pdf-link\s*\{\s*display: block !important/);
  assert.doesNotMatch(organizer,/\.top-notice,header,footer/);
  assert.match(html,/<p class="copyright"><a href="https:\/\/github\.com\/mmillenaa\/mega-predictor"[^>]*>Mega Predictor<\/a> <span><a href="https:\/\/github\.com\/mmillenaa\/mega-predictor"[^>]*>v1\.6 · projeto independente<\/a><\/span>/);
});
