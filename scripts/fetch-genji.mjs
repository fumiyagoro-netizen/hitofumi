#!/usr/bin/env node
import { execSync } from "child_process";
import { writeFileSync, mkdirSync } from "fs";

const chapters = [
  { num: "01", title: "桐壺", file: "5016_9758.html" },
  { num: "02", title: "帚木", file: "5017_9759.html" },
  { num: "03", title: "空蝉", file: "5018_9760.html" },
  { num: "04", title: "夕顔", file: "5019_9762.html" },
  { num: "05", title: "若紫", file: "5020_11254.html" },
  { num: "06", title: "末摘花", file: "5021_11107.html" },
  { num: "07", title: "紅葉賀", file: "5022_11633.html" },
  { num: "08", title: "花宴", file: "5023_10175.html" },
  { num: "09", title: "葵", file: "5024_11085.html" },
  { num: "10", title: "榊", file: "5025_11636.html" },
  { num: "11", title: "花散里", file: "5026_11638.html" },
  { num: "12", title: "須磨", file: "5027_11270.html" },
  { num: "13", title: "明石", file: "5028_11650.html" },
  { num: "14", title: "澪標", file: "5029_10177.html" },
  { num: "15", title: "蓬生", file: "5030_10219.html" },
  { num: "16", title: "関屋", file: "5031_10221.html" },
  { num: "17", title: "絵合", file: "5032_10223.html" },
  { num: "18", title: "松風", file: "5033_11020.html" },
  { num: "19", title: "薄雲", file: "5034_11648.html" },
  { num: "20", title: "朝顔", file: "5035_11652.html" },
  { num: "21", title: "乙女", file: "5036_11906.html" },
  { num: "22", title: "玉鬘", file: "5037_11910.html" },
  { num: "23", title: "初音", file: "5038_10199.html" },
  { num: "24", title: "胡蝶", file: "5039_11657.html" },
  { num: "25", title: "蛍", file: "5040_11669.html" },
  { num: "26", title: "常夏", file: "5041_12171.html" },
  { num: "27", title: "篝火", file: "5042_11844.html" },
  { num: "28", title: "野分", file: "5043_10262.html" },
  { num: "29", title: "行幸", file: "5044_10287.html" },
  { num: "30", title: "藤袴", file: "5045_11024.html" },
  { num: "31", title: "真木柱", file: "5046_12198.html" },
  { num: "32", title: "梅が枝", file: "5047_12202.html" },
  { num: "33", title: "藤のうら葉", file: "5048_12252.html" },
];

const BASE_URL = "https://www.aozora.gr.jp/cards/000052/files/";
const OUT_DIR = "/Users/fumiyamifune/Desktop/hitofumi/scripts/genji-raw";

mkdirSync(OUT_DIR, { recursive: true });

for (const ch of chapters) {
  const url = `${BASE_URL}${ch.file}`;
  console.log(`Fetching ${ch.num} ${ch.title}...`);
  try {
    const html = execSync(
      `curl -s '${url}' | iconv -f SHIFT_JIS -t UTF-8`,
      { maxBuffer: 10 * 1024 * 1024, encoding: "utf-8" }
    );

    // Extract main text - try multiple patterns
    let mainHtml = "";
    const m1 = html.match(/<div class="main_text">([\s\S]*?)<div class="bibliographical_information">/);
    if (m1) {
      mainHtml = m1[1];
    } else {
      const m2 = html.match(/<div class="main_text">([\s\S]*?)<\/body>/);
      if (m2) mainHtml = m2[1];
    }

    if (!mainHtml) {
      console.error(`  FAILED: no main_text found`);
      continue;
    }

    const text = cleanHtml(mainHtml);
    writeFileSync(`${OUT_DIR}/${ch.num}_${ch.title}.txt`, text);
    console.log(`  OK: ${text.length} chars`);
  } catch (e) {
    console.error(`  ERROR: ${e.message}`);
  }
  execSync("sleep 0.3");
}

function cleanHtml(html) {
  let text = html;
  // Remove ruby: keep base text only
  text = text.replace(/<ruby><rb>([^<]*)<\/rb><rp>[^<]*<\/rp><rt>[^<]*<\/rt><rp>[^<]*<\/rp><\/ruby>/g, "$1");
  text = text.replace(/<ruby>([^<]*)<rb>([^<]*)<\/rb>[^]*?<\/ruby>/g, "$2");
  // br -> newline
  text = text.replace(/<br\s*\/?>/g, "\n");
  // Remove all HTML tags
  text = text.replace(/<[^>]+>/g, "");
  // Decode entities
  text = text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ");
  // Normalize whitespace
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  text = text.split("\n").map(l => l.trim()).join("\n");
  text = text.replace(/\n{3,}/g, "\n\n");
  text = text.trim();
  return text;
}

console.log("\nDone!");
