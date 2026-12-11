const path=require('node:path');
const fs=require('node:fs');
const file=process.env.PERF_LH_SPEC;
if(!file)throw Error('Run Lighthouse through the performance runner');
const spec=JSON.parse(fs.readFileSync(file,'utf8'));
const flags=spec.camera?['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture="'+spec.camera+'"'].join(' '):'';
module.exports={ci:{
 collect:{url:[spec.url],numberOfRuns:1,puppeteerScript:path.relative(process.cwd(),path.join(__dirname,'performance-login.cjs')), // lhci joins this with cwd
  settings:{preset:'desktop',disableStorageReset:true,chromeFlags:flags,onlyCategories:['performance']}},
 assert:{assertions:{
  'categories:performance':['warn',{minScore:0.8}],
  'largest-contentful-paint':['warn',{maxNumericValue:2500}],
  'total-blocking-time':['warn',{maxNumericValue:200}],
  'cumulative-layout-shift':['warn',{maxNumericValue:0.1}]
 }},
 upload:{target:'filesystem',outputDir:spec.output}
}};
