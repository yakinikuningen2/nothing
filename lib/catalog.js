// Ranking weights are server-only. Local gameplay deliberately has no points.
const {achievements}=require('../dist/core.js');
const catalog=achievements.map(a=>({achievement_id:a.id,name:a.name,category:a.category,points:[0,10,20,40,80][a.rarity],enabled:true}));
module.exports={catalog,ids:new Set(catalog.map(a=>a.achievement_id))};
