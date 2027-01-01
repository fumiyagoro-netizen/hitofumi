import "server-only";
import type {
  Work,
  WorkMeta,
  WorkBrief,
  WorkRowData,
  AuthorBrief,
  Punchline,
  FeedData,
  FeedItem,
  Haikei,
  WorkOpening,
  OpeningGroup,
  AuthorInfo,
  AutoShelf,
  WorkGuide,
  WorkGuideView,
  WorkAnswers,
} from "@/types/content";
import { hasHaikei } from "@/lib/feed";
import { leadOf } from "@/lib/format";
import { isTranslated } from "@/lib/genbun";
import { dropRubyMarks } from "@/lib/ruby";
import authorsData from "@/data/authors.json";
import openingsData from "@/data/openings.json";
import openingNotesData from "@/data/opening-notes.json";
import sentenceOriginalsData from "@/data/sentence-originals.json";
import answersData from "@/data/answers.json";
import kanikosenGuide from "@/data/guides/kanikosen.json";
import amenimoGuide from "@/data/guides/amenimo.json";
import amedamaGuide from "@/data/guides/amedama.json";
import matsuGuide from "@/data/guides/matsu.json";
import cementGuide from "@/data/guides/cement.json";
import rashomonGuide from "@/data/guides/rashomon.json";
import hanaGuide from "@/data/guides/hana.json";
import sangetsukiGuide from "@/data/guides/sangetsuki.json";
import yodakaGuide from "@/data/guides/yodaka.json";
import budouGuide from "@/data/guides/budou.json";
import darakuGuide from "@/data/guides/daraku.json";
import tonoGuide from "@/data/guides/tono.json";
import gingaGuide from "@/data/guides/ginga.json";
import kaijinGuide from "@/data/guides/kaijin.json";
import dzakaGuide from "@/data/guides/dzaka.json";
import ningenGuide from "@/data/guides/ningen.json";
import kshotenGuide from "@/data/guides/kshoten.json";
import gekashitsuGuide from "@/data/guides/gekashitsu.json";
import ushitsubakiGuide from "@/data/guides/ushitsubaki.json";
import shiseiGuide from "@/data/guides/shisei.json";
import shunkinshoGuide from "@/data/guides/shunkinsho.json";
import saigonoGuide from "@/data/guides/saigono.json";
import chiisakiGuide from "@/data/guides/chiisaki.json";
import ningenisuGuide from "@/data/guides/ningenisu.json";
import toujurouGuide from "@/data/guides/toujurou.json";
import takekurabeGuide from "@/data/guides/takekurabe.json";
import midaregamiGuide from "@/data/guides/midaregami.json";
import merosGuide from "@/data/guides/meros.json";
import gongitsuneGuide from "@/data/guides/gongitsune.json";
import dendenGuide from "@/data/guides/denden.json";
import chumonnoGuide from "@/data/guides/chumonno.json";
import yabunonakaGuide from "@/data/guides/yabunonaka.json";
import senninGuide from "@/data/guides/sennin.json";
import jigokuhenGuide from "@/data/guides/jigokuhen.json";
import meijindenGuide from "@/data/guides/meijinden.json";
import katachiGuide from "@/data/guides/katachi.json";
import fugakuGuide from "@/data/guides/fugaku.json";
import asaGuide from "@/data/guides/asa.json";
import viyonnotGuide from "@/data/guides/viyonnot.json";
import hazakuraGuide from "@/data/guides/hazakura.json";
import kokyoGuide from "@/data/guides/kokyo.json";
import kyojinGuide from "@/data/guides/kyojin.json";
import maihimeGuide from "@/data/guides/maihime.json";
import koyahijiriGuide from "@/data/guides/koyahijiri.json";
import gyofukukiGuide from "@/data/guides/gyofukuki.json";
import chichiKaeruGuide from "@/data/guides/chichi_kaeru.json";
import hakuchiGuide from "@/data/guides/hakuchi.json";
import meotozenzaiGuide from "@/data/guides/meotozenzai.json";
import hagurumaGuide from "@/data/guides/haguruma.json";
import kappaGuide from "@/data/guides/kappa.json";
import gesakuzanmaiGuide from "@/data/guides/gesakuzanmai.json";
import onshuGuide from "@/data/guides/onshu.json";
import usherGuide from "@/data/guides/usher.json";
import rinjikyukoGuide from "@/data/guides/rinjikyuko.json";
import henshinGuide from "@/data/guides/henshin.json";
import futonGuide from "@/data/guides/futon.json";
import bokutouKitanGuide from "@/data/guides/bokutou_kitan.json";
import chaGuide from "@/data/guides/cha.json";
import umareiduruGuide from "@/data/guides/umareiduru.json";
import nekomachiGuide from "@/data/guides/nekomachi.json";
import kouseiGuide from "@/data/guides/kousei.json";
import younenJidaiGuide from "@/data/guides/younen_jidai.json";
import aqseidenGuide from "@/data/guides/aqseiden.json";
import musashinoGuide from "@/data/guides/musashino.json";
import tsumitobatsuGuide from "@/data/guides/tsumitobatsu.json";
import dograGuide from "@/data/guides/dogra.json";
import yaginoutaGuide from "@/data/guides/yaginouta.json";
import tsukiNiHoeruGuide from "@/data/guides/tsuki_ni_hoeru.json";
import sanshiroGuide from "@/data/guides/sanshiro.json";
import chiekoShoGuide from "@/data/guides/chieko_sho.json";
import nominGuide from "@/data/guides/nomin.json";
import ozakiHoysaiSenkuGuide from "@/data/guides/ozaki_hoysai_senku.json";
import kurotokageGuide from "@/data/guides/kurotokage.json";
import byoushouRokushakuGuide from "@/data/guides/byoushou_rokushaku.json";
import jinseiGuide from "@/data/guides/jinsei.json";
import shousatGuide from "@/data/guides/shousat.json";
import fukuoGuide from "@/data/guides/fukuo.json";
import gendairongoGuide from "@/data/guides/gendairongo.json";
import rongomonoGuide from "@/data/guides/rongomono.json";
import akikoShihenGuide from "@/data/guides/akiko_shihen.json";
import hakaiGuide from "@/data/guides/hakai.json";
import doryokuGuide from "@/data/guides/doryoku.json";
import faustGuide from "@/data/guides/faust.json";
import kagiGuide from "@/data/guides/kagi.json";
import genji22Guide from "@/data/guides/genji_22.json";
import genji27Guide from "@/data/guides/genji_27.json";
import genji28Guide from "@/data/guides/genji_28.json";
import genji30Guide from "@/data/guides/genji_30.json";
import genji32Guide from "@/data/guides/genji_32.json";
import genji04Guide from "@/data/guides/genji_04.json";
import genji05Guide from "@/data/guides/genji_05.json";
import genji06Guide from "@/data/guides/genji_06.json";
import genji08Guide from "@/data/guides/genji_08.json";
import genji09Guide from "@/data/guides/genji_09.json";
import genji10Guide from "@/data/guides/genji_10.json";
import genji12Guide from "@/data/guides/genji_12.json";
import genji13Guide from "@/data/guides/genji_13.json";
import genji15Guide from "@/data/guides/genji_15.json";
import genji18Guide from "@/data/guides/genji_18.json";
import yumejuyaGuide from "@/data/guides/yumejuya.json";
import lemonGuide from "@/data/guides/lemon.json";
import sakuranokinoshitaGuide from "@/data/guides/sakuranokinoshita.json";
import takasebuneGuide from "@/data/guides/takasebune.json";
import sanshodayuGuide from "@/data/guides/sanshodayu.json";
import abeichizokuGuide from "@/data/guides/abeichizoku.json";
import kumonoitoGuide from "@/data/guides/kumonoito.json";
import mikanGuide from "@/data/guides/mikan.json";
import toshishunGuide from "@/data/guides/toshishun.json";
import majutsuGuide from "@/data/guides/majutsu.json";
import yamanashiGuide from "@/data/guides/yamanashi.json";
import tebukuroGuide from "@/data/guides/tebukuro.json";
import torokkoGuide from "@/data/guides/torokko.json";
import gaucheGuide from "@/data/guides/gauche.json";
import sakuranomoriGuide from "@/data/guides/sakuranomori.json";
import kokoroGuide from "@/data/guides/kokoro.json";
import botchanGuide from "@/data/guides/botchan.json";
import kusamakuraGuide from "@/data/guides/kusamakura.json";
import wagahaiGuide from "@/data/guides/wagahai.json";
import sorekaraGuide from "@/data/guides/sorekara.json";
import shayoGuide from "@/data/guides/shayo.json";
import joseitoGuide from "@/data/guides/joseito.json";
import kakekomiuttaeGuide from "@/data/guides/kakekomiuttae.json";
import kazenomatasaburoGuide from "@/data/guides/kazenomatasaburo.json";
import riryoGuide from "@/data/guides/riryo.json";
import kazetachinuGuide from "@/data/guides/kazetachinu.json";
import chijinGuide from "@/data/guides/chijin.json";
import jusanyaGuide from "@/data/guides/jusanya.json";
import nigorieGuide from "@/data/guides/nigorie.json";
import rogiShoGuide from "@/data/guides/rogi_sho.json";
import momotaroGuide from "@/data/guides/momotaro.json";
import sarukaniGuide from "@/data/guides/sarukani.json";
import akairousokuGuide from "@/data/guides/akairousoku.json";
import akaifuneGuide from "@/data/guides/akaifune.json";
import kimiShinitamouKotoNakareGuide from "@/data/guides/kimi_shinitamou_koto_nakare.json";
import outouGuide from "@/data/guides/outou.json";
import ougonfukeiGuide from "@/data/guides/ougonfukei.json";
import chikukendanGuide from "@/data/guides/chikukendan.json";
import aruahouGuide from "@/data/guides/aruahou.json";
import kitsuneGuide from "@/data/guides/kitsune.json";
import kamifusenGuide from "@/data/guides/kamifusen.json";
import haeGuide from "@/data/guides/hae.json";
import genji11Guide from "@/data/guides/genji_11.json";
import genji16Guide from "@/data/guides/genji_16.json";
import leonardoGuide from "@/data/guides/leonardo.json";
import pascalGuide from "@/data/guides/pascal.json";
import kagakuGuide from "@/data/guides/kagaku.json";
import genji03Guide from "@/data/guides/genji_03.json";
import genji23Guide from "@/data/guides/genji_23.json";
import kanashikiGanguGuide from "@/data/guides/kanashiki_gangu.json";
import genji17Guide from "@/data/guides/genji_17.json";
import genji25Guide from "@/data/guides/genji_25.json";
import soutaiGuide from "@/data/guides/soutai.json";
import genji24Guide from "@/data/guides/genji_24.json";
import genji26Guide from "@/data/guides/genji_26.json";
import genji20Guide from "@/data/guides/genji_20.json";
import genji33Guide from "@/data/guides/genji_33.json";
import genji29Guide from "@/data/guides/genji_29.json";
import genji01Guide from "@/data/guides/genji_01.json";
import genji07Guide from "@/data/guides/genji_07.json";
import genji19Guide from "@/data/guides/genji_19.json";
import genji14Guide from "@/data/guides/genji_14.json";
import genji31Guide from "@/data/guides/genji_31.json";
import genji02Guide from "@/data/guides/genji_02.json";
import genji21Guide from "@/data/guides/genji_21.json";
import ichiakuNoSunaGuide from "@/data/guides/ichiaku_no_suna.json";
import kojinGuide from "@/data/guides/kojin.json";
import omoidenokiGuide from "@/data/guides/omoidenoki.json";
import ikiGuide from "@/data/guides/iki.json";
import mazushikiGuide from "@/data/guides/mazushiki.json";
import bigakuGuide from "@/data/guides/bigaku.json";
import tetsugakuGuide from "@/data/guides/tetsugaku.json";
import gakumonGuide from "@/data/guides/gakumon.json";
import waldenGuide from "@/data/guides/walden.json";
import aiGuide from "@/data/guides/ai.json";
import jikeiGuide from "@/data/guides/jikei.json";
import hojokiGuide from "@/data/guides/hojoki.json";
import hojokiSatoGuide from "@/data/guides/hojoki_sato.json";
import bindumeJigokuGuide from "@/data/guides/bindume_jigoku.json";
import ineiRaisanGuide from "@/data/guides/inei_raisan.json";
import sensouSekininshaGuide from "@/data/guides/sensou_sekininsha.json";
import natsuNoSouretsuGuide from "@/data/guides/natsu_no_souretsu.json";
import yukionnaGuide from "@/data/guides/yukionna.json";
import haruWaBashaGuide from "@/data/guides/haru_wa_basha.json";
import fukinToUonomachiGuide from "@/data/guides/fukin_to_uonomachi.json";
import kawaiiOnnaGuide from "@/data/guides/kawaii_onna.json";
import tsuzumiKurabeGuide from "@/data/guides/tsuzumi_kurabe.json";
import mojikaGuide from "@/data/guides/mojika.json";
import otsuberuGuide from "@/data/guides/otsuberu.json";
import nihonBunkaShikanGuide from "@/data/guides/nihon_bunka_shikan.json";
import yaneuraGuide from "@/data/guides/yaneura.json";
import nogikuNoHakaGuide from "@/data/guides/nogiku_no_haka.json";
import miminashiHoichiGuide from "@/data/guides/miminashi_hoichi.json";
import kuronekoGuide from "@/data/guides/kuroneko.json";
import matchUriGuide from "@/data/guides/match_uri.json";
import natsuNoHanaGuide from "@/data/guides/natsu_no_hana.json";
import inochiNoShoyaGuide from "@/data/guides/inochi_no_shoya.json";
import sakuraNoSonoGuide from "@/data/guides/sakura_no_sono.json";
import danjikiGeininGuide from "@/data/guides/danjiki_geinin.json";
import donguriGuide from "@/data/guides/donguri.json";
import kubikazariGuide from "@/data/guides/kubikazari.json";
import nobaraGuide from "@/data/guides/nobara.json";
import nametokoyamaGuide from "@/data/guides/nametokoyama.json";
import tokatontonGuide from "@/data/guides/tokatonton.json";
import imogayuGuide from "@/data/guides/imogayu.json";
import tensaiKokubouGuide from "@/data/guides/tensai_kokubou.json";
import ningyoHimeGuide from "@/data/guides/ningyo_hime.json";
import gaitouGuide from "@/data/guides/gaitou.json";
import tenshuGuide from "@/data/guides/tenshu.json";
import otsugomoriGuide from "@/data/guides/otsugomori.json";
import taketoriGuide from "@/data/guides/taketori.json";
import tosaNikkiGuide from "@/data/guides/tosa_nikki.json";
import sokuryousenGuide from "@/data/guides/sokuryousen.json";
import hanabiGuide from "@/data/guides/hanabi.json";
import pariMusukoGuide from "@/data/guides/pari_musuko.json";
import hiNiOwareteGuide from "@/data/guides/hi_ni_owarete.json";
import risshunTamagoGuide from "@/data/guides/risshun_tamago.json";
import kondoKagakuGuide from "@/data/guides/kondo_kagaku.json";
import kaneiBudoGuide from "@/data/guides/kanei_budo.json";
import shiMadeGuide from "@/data/guides/shi_made.json";
import sumidagawaGuide from "@/data/guides/sumidagawa.json";
import garasudoGuide from "@/data/guides/garasudo.json";
import hiyorigetaGuide from "@/data/guides/hiyorigeta.json";
import merosData from "@/data/works/meros.json";
import joseitoData from "@/data/works/joseito.json";
import fugakuData from "@/data/works/fugaku.json";
import ningenData from "@/data/works/ningen.json";
import shayoData from "@/data/works/shayo.json";
import gingaData from "@/data/works/ginga.json";
import rashomonData from "@/data/works/rashomon.json";
import sangetsukiData from "@/data/works/sangetsuki.json";
import lemonData from "@/data/works/lemon.json";
import yodakaData from "@/data/works/yodaka.json";
// 2022年ランキング追加分
import kumonoitoData from "@/data/works/kumonoito.json";
import hanaData from "@/data/works/hana.json";
import darakuData from "@/data/works/daraku.json";
import amenimoData from "@/data/works/amenimo.json";
import dzakaData from "@/data/works/dzaka.json";
import viyonnotData from "@/data/works/viyonnot.json";
import maihimeData from "@/data/works/maihime.json";
import ningenisuData from "@/data/works/ningenisu.json";
import kaijinData from "@/data/works/kaijin.json";
import yumejuyaData from "@/data/works/yumejuya.json";
import henshinData from "@/data/works/henshin.json";
import gakumonData from "@/data/works/gakumon.json";
import kanikosenData from "@/data/works/kanikosen.json";
import omoidenokiData from "@/data/works/omoidenoki.json";
import botchanData from "@/data/works/botchan.json";
import kusamakuraData from "@/data/works/kusamakura.json";
import dograData from "@/data/works/dogra.json";
import sanshiroData from "@/data/works/sanshiro.json";
import kokoroData from "@/data/works/kokoro.json";
import chijinData from "@/data/works/chijin.json";
import tsumitobatsuData from "@/data/works/tsumitobatsu.json";
import wagahaiData from "@/data/works/wagahai.json";
import tonoData from "@/data/works/tono.json";
import kazetachinuData from "@/data/works/kazetachinu.json";
import koyahijiriData from "@/data/works/koyahijiri.json";
import chiisakiData from "@/data/works/chiisaki.json";
import toshishunData from "@/data/works/toshishun.json";
import takasebuneData from "@/data/works/takasebune.json";
import tebukuroData from "@/data/works/tebukuro.json";
import gongitsuneData from "@/data/works/gongitsune.json";
import umareiduruData from "@/data/works/umareiduru.json";
import meotozenzaiData from "@/data/works/meotozenzai.json";
import hakaiData from "@/data/works/hakai.json";
import sakuranomoriData from "@/data/works/sakuranomori.json";
import musashinoData from "@/data/works/musashino.json";
// 教養・哲学・思想作品
import nominData from "@/data/works/nomin.json";
import kouseiData from "@/data/works/kousei.json";
import kagakuData from "@/data/works/kagaku.json";
import kojinData from "@/data/works/kojin.json";
import jinseiData from "@/data/works/jinsei.json";
import chaData from "@/data/works/cha.json";
import ikiData from "@/data/works/iki.json";
import tetsugakuData from "@/data/works/tetsugaku.json";
import doryokuData from "@/data/works/doryoku.json";
import jikeiData from "@/data/works/jikei.json";
import aiData from "@/data/works/ai.json";
import bigakuData from "@/data/works/bigaku.json";
import soutaiData from "@/data/works/soutai.json";
import shousatData from "@/data/works/shousat.json";
import leonardoData from "@/data/works/leonardo.json";
import waldenData from "@/data/works/walden.json";
import gendairongoData from "@/data/works/gendairongo.json";
import pascalData from "@/data/works/pascal.json";
import faustData from "@/data/works/faust.json";
import rongomonoData from "@/data/works/rongomono.json";
import chumonnoData from "@/data/works/chumonno.json";
import gaucheData from "@/data/works/gauche.json";
import mikanData from "@/data/works/mikan.json";
import torokkoData from "@/data/works/torokko.json";
// 超短編作品
import haeData from "@/data/works/hae.json";
import saigonoData from "@/data/works/saigono.json";
import dendenData from "@/data/works/denden.json";
import majutsuData from "@/data/works/majutsu.json";
import momotaroData from "@/data/works/momotaro.json";
import gyofukukiData from "@/data/works/gyofukuki.json";
import ushitsubakiData from "@/data/works/ushitsubaki.json";
import meijindenData from "@/data/works/meijinden.json";
import yamanashiData from "@/data/works/yamanashi.json";
import hazakuraData from "@/data/works/hazakura.json";
// 新規追加作品
import yaginoutaData from "@/data/works/yaginouta.json";
import fukuoData from "@/data/works/fukuo.json";
// 超短編作品（追加バッチ）
import budouData from "@/data/works/budou.json";
import asaData from "@/data/works/asa.json";
import cementData from "@/data/works/cement.json";
import matsuData from "@/data/works/matsu.json";
import senninData from "@/data/works/sennin.json";
import kitsuneData from "@/data/works/kitsune.json";
import amedamaData from "@/data/works/amedama.json";
import sarukaniData from "@/data/works/sarukani.json";
// 新規追加作品（5作品）
import aruahouData from "@/data/works/aruahou.json";
import shiseiData from "@/data/works/shisei.json";
import gekashitsuData from "@/data/works/gekashitsu.json";
import kshotenData from "@/data/works/kshoten.json";
import akairousokuData from "@/data/works/akairousoku.json";
// 短編作品（追加バッチ2）
import chikukendanData from "@/data/works/chikukendan.json";
import ougonfukeiData from "@/data/works/ougonfukei.json";
import toujurouData from "@/data/works/toujurou.json";
import akaifuneData from "@/data/works/akaifune.json";
import katachiData from "@/data/works/katachi.json";
// 源氏物語（与謝野晶子訳）01〜33
import genji01Data from "@/data/works/genji_01.json";
import genji02Data from "@/data/works/genji_02.json";
import genji03Data from "@/data/works/genji_03.json";
import genji04Data from "@/data/works/genji_04.json";
import genji05Data from "@/data/works/genji_05.json";
import genji06Data from "@/data/works/genji_06.json";
import genji07Data from "@/data/works/genji_07.json";
import genji08Data from "@/data/works/genji_08.json";
import genji09Data from "@/data/works/genji_09.json";
import genji10Data from "@/data/works/genji_10.json";
import genji11Data from "@/data/works/genji_11.json";
import genji12Data from "@/data/works/genji_12.json";
import genji13Data from "@/data/works/genji_13.json";
import genji14Data from "@/data/works/genji_14.json";
import genji15Data from "@/data/works/genji_15.json";
import genji16Data from "@/data/works/genji_16.json";
import genji17Data from "@/data/works/genji_17.json";
import genji18Data from "@/data/works/genji_18.json";
import genji19Data from "@/data/works/genji_19.json";
import genji20Data from "@/data/works/genji_20.json";
import genji21Data from "@/data/works/genji_21.json";
import genji22Data from "@/data/works/genji_22.json";
import genji23Data from "@/data/works/genji_23.json";
import genji24Data from "@/data/works/genji_24.json";
import genji25Data from "@/data/works/genji_25.json";
import genji26Data from "@/data/works/genji_26.json";
import genji27Data from "@/data/works/genji_27.json";
import genji28Data from "@/data/works/genji_28.json";
import genji29Data from "@/data/works/genji_29.json";
import genji30Data from "@/data/works/genji_30.json";
import genji31Data from "@/data/works/genji_31.json";
import genji32Data from "@/data/works/genji_32.json";
import genji33Data from "@/data/works/genji_33.json";
// 手動readable追加作品（9作品）
import takekurabeData from "@/data/works/takekurabe.json";
import ichiakuNoSunaData from "@/data/works/ichiaku_no_suna.json";
import kimiShinitamouData from "@/data/works/kimi_shinitamou_koto_nakare.json";
import kamifusenData from "@/data/works/kamifusen.json";
import chiekoShoData from "@/data/works/chieko_sho.json";
import nekomachiData from "@/data/works/nekomachi.json";
import chichiKaeruData from "@/data/works/chichi_kaeru.json";
import rogiShoData from "@/data/works/rogi_sho.json";
import bokutouKitanData from "@/data/works/bokutou_kitan.json";
import midaregamiData from "@/data/works/midaregami.json";
import akikoShihenData from "@/data/works/akiko_shihen.json";
import futonData from "@/data/works/futon.json";
import byoushouRokushakuData from "@/data/works/byoushou_rokushaku.json";
import younenJidaiData from "@/data/works/younen_jidai.json";
import mazushikiData from "@/data/works/mazushiki.json";
import tsukiNiHoeruData from "@/data/works/tsuki_ni_hoeru.json";
import ozakiHoysaiSenkuData from "@/data/works/ozaki_hoysai_senku.json";
import kanashikiGanguData from "@/data/works/kanashiki_gangu.json";
import kappaData from "@/data/works/kappa.json";
import hagurumaData from "@/data/works/haguruma.json";
import onshuData from "@/data/works/onshu.json";
import shunkinshoData from "@/data/works/shunkinsho.json";
import kurotokageData from "@/data/works/kurotokage.json";
import kagiData from "@/data/works/kagi.json";
import yabunonakaData from "@/data/works/yabunonaka.json";
import kyojinData from "@/data/works/kyojin.json";
import aqseidenData from "@/data/works/aqseiden.json";
import kokyoData from "@/data/works/kokyo.json";
import hakuchiData from "@/data/works/hakuchi.json";
import usherData from "@/data/works/usher.json";
import rinjikyukoData from "@/data/works/rinjikyuko.json";
import jigokuhenData from "@/data/works/jigokuhen.json";
import gesakuzanmaiData from "@/data/works/gesakuzanmai.json";
import sanshodayuData from "@/data/works/sanshodayu.json";
import abeichizokuData from "@/data/works/abeichizoku.json";
import sorekaraData from "@/data/works/sorekara.json";
import kakekomiuttaeData from "@/data/works/kakekomiuttae.json";
import outouData from "@/data/works/outou.json";
import kazenomatasaburoData from "@/data/works/kazenomatasaburo.json";
import nigorieData from "@/data/works/nigorie.json";
import jusanyaData from "@/data/works/jusanya.json";
import sakuranokinoshitaData from "@/data/works/sakuranokinoshita.json";
import riryoData from "@/data/works/riryo.json";
import hojokiData from "@/data/works/hojoki.json";
import hojokiSatoData from "@/data/works/hojoki_sato.json";
import bindumeJigokuData from "@/data/works/bindume_jigoku.json";
import ineiRaisanData from "@/data/works/inei_raisan.json";
import sensouSekininshaData from "@/data/works/sensou_sekininsha.json";
import natsuNoSouretsuData from "@/data/works/natsu_no_souretsu.json";
import yukionnaData from "@/data/works/yukionna.json";
import haruWaBashaData from "@/data/works/haru_wa_basha.json";
import fukinToUonomachiData from "@/data/works/fukin_to_uonomachi.json";
import kawaiiOnnaData from "@/data/works/kawaii_onna.json";
import tsuzumiKurabeData from "@/data/works/tsuzumi_kurabe.json";
import mojikaData from "@/data/works/mojika.json";
import otsuberuData from "@/data/works/otsuberu.json";
import nihonBunkaShikanData from "@/data/works/nihon_bunka_shikan.json";
import yaneuraData from "@/data/works/yaneura.json";
import nogikuNoHakaData from "@/data/works/nogiku_no_haka.json";
import miminashiHoichiData from "@/data/works/miminashi_hoichi.json";
import kuronekoData from "@/data/works/kuroneko.json";
import matchUriData from "@/data/works/match_uri.json";
import natsuNoHanaData from "@/data/works/natsu_no_hana.json";
import inochiNoShoyaData from "@/data/works/inochi_no_shoya.json";
import sakuraNoSonoData from "@/data/works/sakura_no_sono.json";
import danjikiGeininData from "@/data/works/danjiki_geinin.json";
import donguriData from "@/data/works/donguri.json";
import kubikazariData from "@/data/works/kubikazari.json";
import nobaraData from "@/data/works/nobara.json";
import nametokoyamaData from "@/data/works/nametokoyama.json";
import tokatontonData from "@/data/works/tokatonton.json";
import imogayuData from "@/data/works/imogayu.json";
import tensaiKokubouData from "@/data/works/tensai_kokubou.json";
import ningyoHimeData from "@/data/works/ningyo_hime.json";
import gaitouData from "@/data/works/gaitou.json";
import tenshuData from "@/data/works/tenshu.json";
import otsugomoriData from "@/data/works/otsugomori.json";
import taketoriData from "@/data/works/taketori.json";
import tosaNikkiData from "@/data/works/tosa_nikki.json";
import sokuryousenData from "@/data/works/sokuryousen.json";
import hanabiData from "@/data/works/hanabi.json";
import pariMusukoData from "@/data/works/pari_musuko.json";
import hiNiOwareteData from "@/data/works/hi_ni_owarete.json";
import risshunTamagoData from "@/data/works/risshun_tamago.json";
import kondoKagakuData from "@/data/works/kondo_kagaku.json";
import kaneiBudoData from "@/data/works/kanei_budo.json";
import shiMadeData from "@/data/works/shi_made.json";
import sumidagawaData from "@/data/works/sumidagawa.json";
import garasudoData from "@/data/works/garasudo.json";
import hiyorigetaData from "@/data/works/hiyorigeta.json";

const works: Work[] = [
  merosData as unknown as Work,
  joseitoData as unknown as Work,
  fugakuData as unknown as Work,
  ningenData as unknown as Work,
  shayoData as unknown as Work,
  gingaData as unknown as Work,
  rashomonData as unknown as Work,
  sangetsukiData as unknown as Work,
  lemonData as unknown as Work,
  yodakaData as unknown as Work,
  // 2022年ランキング追加分
  kumonoitoData as unknown as Work,
  hanaData as unknown as Work,
  darakuData as unknown as Work,
  amenimoData as unknown as Work,
  dzakaData as unknown as Work,
  viyonnotData as unknown as Work,
  maihimeData as unknown as Work,
  ningenisuData as unknown as Work,
  kaijinData as unknown as Work,
  yumejuyaData as unknown as Work,
  henshinData as unknown as Work,
  gakumonData as unknown as Work,
  kanikosenData as unknown as Work,
  omoidenokiData as unknown as Work,
  botchanData as unknown as Work,
  kusamakuraData as unknown as Work,
  dograData as unknown as Work,
  sanshiroData as unknown as Work,
  kokoroData as unknown as Work,
  chijinData as unknown as Work,
  tsumitobatsuData as unknown as Work,
  wagahaiData as unknown as Work,
  tonoData as unknown as Work,
  kazetachinuData as unknown as Work,
  koyahijiriData as unknown as Work,
  chiisakiData as unknown as Work,
  toshishunData as unknown as Work,
  takasebuneData as unknown as Work,
  tebukuroData as unknown as Work,
  gongitsuneData as unknown as Work,
  umareiduruData as unknown as Work,
  meotozenzaiData as unknown as Work,
  hakaiData as unknown as Work,
  sakuranomoriData as unknown as Work,
  musashinoData as unknown as Work,
  // 教養・哲学・思想作品
  nominData as unknown as Work,
  kouseiData as unknown as Work,
  kagakuData as unknown as Work,
  kojinData as unknown as Work,
  jinseiData as unknown as Work,
  chaData as unknown as Work,
  ikiData as unknown as Work,
  tetsugakuData as unknown as Work,
  doryokuData as unknown as Work,
  jikeiData as unknown as Work,
  aiData as unknown as Work,
  bigakuData as unknown as Work,
  soutaiData as unknown as Work,
  shousatData as unknown as Work,
  leonardoData as unknown as Work,
  waldenData as unknown as Work,
  gendairongoData as unknown as Work,
  pascalData as unknown as Work,
  faustData as unknown as Work,
  rongomonoData as unknown as Work,
  chumonnoData as unknown as Work,
  gaucheData as unknown as Work,
  mikanData as unknown as Work,
  torokkoData as unknown as Work,
  // 超短編作品
  haeData as unknown as Work,
  saigonoData as unknown as Work,
  dendenData as unknown as Work,
  majutsuData as unknown as Work,
  momotaroData as unknown as Work,
  gyofukukiData as unknown as Work,
  ushitsubakiData as unknown as Work,
  meijindenData as unknown as Work,
  yamanashiData as unknown as Work,
  hazakuraData as unknown as Work,
  // 新規追加作品
  yaginoutaData as unknown as Work,
  fukuoData as unknown as Work,
  // 超短編作品（追加バッチ）
  budouData as unknown as Work,
  asaData as unknown as Work,
  cementData as unknown as Work,
  matsuData as unknown as Work,
  senninData as unknown as Work,
  kitsuneData as unknown as Work,
  amedamaData as unknown as Work,
  sarukaniData as unknown as Work,
  // 新規追加作品（5作品）
  aruahouData as unknown as Work,
  shiseiData as unknown as Work,
  gekashitsuData as unknown as Work,
  kshotenData as unknown as Work,
  akairousokuData as unknown as Work,
  // 短編作品（追加バッチ2）
  chikukendanData as unknown as Work,
  ougonfukeiData as unknown as Work,
  toujurouData as unknown as Work,
  akaifuneData as unknown as Work,
  katachiData as unknown as Work,
  // 源氏物語（与謝野晶子訳）01〜33
  genji01Data as unknown as Work,
  genji02Data as unknown as Work,
  genji03Data as unknown as Work,
  genji04Data as unknown as Work,
  genji05Data as unknown as Work,
  genji06Data as unknown as Work,
  genji07Data as unknown as Work,
  genji08Data as unknown as Work,
  genji09Data as unknown as Work,
  genji10Data as unknown as Work,
  genji11Data as unknown as Work,
  genji12Data as unknown as Work,
  genji13Data as unknown as Work,
  genji14Data as unknown as Work,
  genji15Data as unknown as Work,
  genji16Data as unknown as Work,
  genji17Data as unknown as Work,
  genji18Data as unknown as Work,
  genji19Data as unknown as Work,
  genji20Data as unknown as Work,
  genji21Data as unknown as Work,
  genji22Data as unknown as Work,
  genji23Data as unknown as Work,
  genji24Data as unknown as Work,
  genji25Data as unknown as Work,
  genji26Data as unknown as Work,
  genji27Data as unknown as Work,
  genji28Data as unknown as Work,
  genji29Data as unknown as Work,
  genji30Data as unknown as Work,
  genji31Data as unknown as Work,
  genji32Data as unknown as Work,
  genji33Data as unknown as Work,
  // 手動readable追加作品（9作品）
  takekurabeData as unknown as Work,
  ichiakuNoSunaData as unknown as Work,
  kimiShinitamouData as unknown as Work,
  kamifusenData as unknown as Work,
  chiekoShoData as unknown as Work,
  nekomachiData as unknown as Work,
  chichiKaeruData as unknown as Work,
  rogiShoData as unknown as Work,
  bokutouKitanData as unknown as Work,
  midaregamiData as unknown as Work,
  akikoShihenData as unknown as Work,
  futonData as unknown as Work,
  byoushouRokushakuData as unknown as Work,
  younenJidaiData as unknown as Work,
  mazushikiData as unknown as Work,
  tsukiNiHoeruData as unknown as Work,
  ozakiHoysaiSenkuData as unknown as Work,
  kanashikiGanguData as unknown as Work,
  kappaData as unknown as Work,
  hagurumaData as unknown as Work,
  onshuData as unknown as Work,
  shunkinshoData as unknown as Work,
  kurotokageData as unknown as Work,
  kagiData as unknown as Work,
  yabunonakaData as unknown as Work,
  kyojinData as unknown as Work,
  aqseidenData as unknown as Work,
  kokyoData as unknown as Work,
  hakuchiData as unknown as Work,
  usherData as unknown as Work,
  rinjikyukoData as unknown as Work,
  jigokuhenData as unknown as Work,
  gesakuzanmaiData as unknown as Work,
  sanshodayuData as unknown as Work,
  abeichizokuData as unknown as Work,
  sorekaraData as unknown as Work,
  kakekomiuttaeData as unknown as Work,
  outouData as unknown as Work,
  kazenomatasaburoData as unknown as Work,
  nigorieData as unknown as Work,
  jusanyaData as unknown as Work,
  sakuranokinoshitaData as unknown as Work,
  riryoData as unknown as Work,
  hojokiData as unknown as Work,
  hojokiSatoData as unknown as Work,
  bindumeJigokuData as unknown as Work,
  ineiRaisanData as unknown as Work,
  sensouSekininshaData as unknown as Work,
  natsuNoSouretsuData as unknown as Work,
  yukionnaData as unknown as Work,
  haruWaBashaData as unknown as Work,
  fukinToUonomachiData as unknown as Work,
  kawaiiOnnaData as unknown as Work,
  tsuzumiKurabeData as unknown as Work,
  mojikaData as unknown as Work,
  otsuberuData as unknown as Work,
  nihonBunkaShikanData as unknown as Work,
  yaneuraData as unknown as Work,
  nogikuNoHakaData as unknown as Work,
  miminashiHoichiData as unknown as Work,
  kuronekoData as unknown as Work,
  matchUriData as unknown as Work,
  natsuNoHanaData as unknown as Work,
  inochiNoShoyaData as unknown as Work,
  sakuraNoSonoData as unknown as Work,
  danjikiGeininData as unknown as Work,
  donguriData as unknown as Work,
  kubikazariData as unknown as Work,
  nobaraData as unknown as Work,
  nametokoyamaData as unknown as Work,
  tokatontonData as unknown as Work,
  imogayuData as unknown as Work,
  tensaiKokubouData as unknown as Work,
  ningyoHimeData as unknown as Work,
  gaitouData as unknown as Work,
  tenshuData as unknown as Work,
  otsugomoriData as unknown as Work,
  taketoriData as unknown as Work,
  tosaNikkiData as unknown as Work,
  sokuryousenData as unknown as Work,
  hanabiData as unknown as Work,
  pariMusukoData as unknown as Work,
  hiNiOwareteData as unknown as Work,
  risshunTamagoData as unknown as Work,
  kondoKagakuData as unknown as Work,
  kaneiBudoData as unknown as Work,
  shiMadeData as unknown as Work,
  sumidagawaData as unknown as Work,
  garasudoData as unknown as Work,
  hiyorigetaData as unknown as Work,
];

/**
 * sectionsを除外した軽量Work。
 * 作品ごとに1つだけ作って使い回す。同じオブジェクトならページに埋め込むときに
 * 1回分にまとめられるので、同じ作品データが何重にも送られない。
 */
const metaCache = new Map<string, WorkMeta>();
function stripSections(w: Work): WorkMeta {
  const cached = metaCache.get(w.work_id);
  if (cached) return cached;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { sections, ...meta } = w;
  metaCache.set(w.work_id, meta);
  return meta;
}

export function getAllWorks(): WorkMeta[] {
  return works.map(stripSections);
}

/** sections付きの完全データ（読書ページ専用） */
export function getWorkFull(workId: string): Work | undefined {
  return works.find((w) => w.work_id === workId);
}

export function getWork(workId: string): WorkMeta | undefined {
  const w = works.find((w) => w.work_id === workId);
  return w ? stripSections(w) : undefined;
}

// ---------------------------------------------------------------------------
// 作品ページに書き足す読みどころ（API を使わず、本文を全部読んで書いたもの）
// 作品データとは別に持ち、作品ページだけが読む。一覧・読む画面・一文のページには入らない。
// ---------------------------------------------------------------------------

const guides: Record<string, WorkGuide> = {
  kanikosen: kanikosenGuide as WorkGuide,
  amenimo: amenimoGuide as WorkGuide,
  amedama: amedamaGuide as WorkGuide,
  matsu: matsuGuide as WorkGuide,
  cement: cementGuide as WorkGuide,
  rashomon: rashomonGuide as WorkGuide,
  hana: hanaGuide as WorkGuide,
  sangetsuki: sangetsukiGuide as WorkGuide,
  yodaka: yodakaGuide as WorkGuide,
  budou: budouGuide as WorkGuide,
  daraku: darakuGuide as WorkGuide,
  tono: tonoGuide as WorkGuide,
  ginga: gingaGuide as WorkGuide,
  kaijin: kaijinGuide as WorkGuide,
  dzaka: dzakaGuide as WorkGuide,
  ningen: ningenGuide as WorkGuide,
  kshoten: kshotenGuide as WorkGuide,
  gekashitsu: gekashitsuGuide as WorkGuide,
  ushitsubaki: ushitsubakiGuide as WorkGuide,
  shisei: shiseiGuide as WorkGuide,
  shunkinsho: shunkinshoGuide as WorkGuide,
  saigono: saigonoGuide as WorkGuide,
  chiisaki: chiisakiGuide as WorkGuide,
  ningenisu: ningenisuGuide as WorkGuide,
  toujurou: toujurouGuide as WorkGuide,
  takekurabe: takekurabeGuide as WorkGuide,
  midaregami: midaregamiGuide as WorkGuide,
  meros: merosGuide as WorkGuide,
  gongitsune: gongitsuneGuide as WorkGuide,
  denden: dendenGuide as WorkGuide,
  chumonno: chumonnoGuide as WorkGuide,
  yabunonaka: yabunonakaGuide as WorkGuide,
  sennin: senninGuide as WorkGuide,
  jigokuhen: jigokuhenGuide as WorkGuide,
  meijinden: meijindenGuide as WorkGuide,
  katachi: katachiGuide as WorkGuide,
  fugaku: fugakuGuide as WorkGuide,
  asa: asaGuide as WorkGuide,
  viyonnot: viyonnotGuide as WorkGuide,
  hazakura: hazakuraGuide as WorkGuide,
  kokyo: kokyoGuide as WorkGuide,
  kyojin: kyojinGuide as WorkGuide,
  maihime: maihimeGuide as WorkGuide,
  koyahijiri: koyahijiriGuide as WorkGuide,
  gyofukuki: gyofukukiGuide as WorkGuide,
  chichi_kaeru: chichiKaeruGuide as WorkGuide,
  hakuchi: hakuchiGuide as WorkGuide,
  meotozenzai: meotozenzaiGuide as WorkGuide,
  haguruma: hagurumaGuide as WorkGuide,
  kappa: kappaGuide as WorkGuide,
  gesakuzanmai: gesakuzanmaiGuide as WorkGuide,
  onshu: onshuGuide as WorkGuide,
  usher: usherGuide as WorkGuide,
  rinjikyuko: rinjikyukoGuide as WorkGuide,
  henshin: henshinGuide as WorkGuide,
  futon: futonGuide as WorkGuide,
  bokutou_kitan: bokutouKitanGuide as WorkGuide,
  cha: chaGuide as WorkGuide,
  umareiduru: umareiduruGuide as WorkGuide,
  nekomachi: nekomachiGuide as WorkGuide,
  kousei: kouseiGuide as WorkGuide,
  younen_jidai: younenJidaiGuide as WorkGuide,
  aqseiden: aqseidenGuide as WorkGuide,
  musashino: musashinoGuide as WorkGuide,
  tsumitobatsu: tsumitobatsuGuide as WorkGuide,
  dogra: dograGuide as WorkGuide,
  yaginouta: yaginoutaGuide as WorkGuide,
  tsuki_ni_hoeru: tsukiNiHoeruGuide as WorkGuide,
  sanshiro: sanshiroGuide as WorkGuide,
  chieko_sho: chiekoShoGuide as WorkGuide,
  nomin: nominGuide as WorkGuide,
  ozaki_hoysai_senku: ozakiHoysaiSenkuGuide as WorkGuide,
  kurotokage: kurotokageGuide as WorkGuide,
  byoushou_rokushaku: byoushouRokushakuGuide as WorkGuide,
  jinsei: jinseiGuide as WorkGuide,
  shousat: shousatGuide as WorkGuide,
  fukuo: fukuoGuide as WorkGuide,
  gendairongo: gendairongoGuide as WorkGuide,
  rongomono: rongomonoGuide as WorkGuide,
  akiko_shihen: akikoShihenGuide as WorkGuide,
  hakai: hakaiGuide as WorkGuide,
  doryoku: doryokuGuide as WorkGuide,
  faust: faustGuide as WorkGuide,
  kagi: kagiGuide as WorkGuide,
  genji_22: genji22Guide as WorkGuide,
  genji_27: genji27Guide as WorkGuide,
  genji_28: genji28Guide as WorkGuide,
  genji_30: genji30Guide as WorkGuide,
  genji_32: genji32Guide as WorkGuide,
  genji_04: genji04Guide as WorkGuide,
  genji_05: genji05Guide as WorkGuide,
  genji_06: genji06Guide as WorkGuide,
  genji_08: genji08Guide as WorkGuide,
  genji_09: genji09Guide as WorkGuide,
  genji_10: genji10Guide as WorkGuide,
  genji_12: genji12Guide as WorkGuide,
  genji_13: genji13Guide as WorkGuide,
  genji_15: genji15Guide as WorkGuide,
  genji_18: genji18Guide as WorkGuide,
  yumejuya: yumejuyaGuide as WorkGuide,
  lemon: lemonGuide as WorkGuide,
  sakuranokinoshita: sakuranokinoshitaGuide as WorkGuide,
  takasebune: takasebuneGuide as WorkGuide,
  sanshodayu: sanshodayuGuide as WorkGuide,
  abeichizoku: abeichizokuGuide as WorkGuide,
  kumonoito: kumonoitoGuide as WorkGuide,
  mikan: mikanGuide as WorkGuide,
  toshishun: toshishunGuide as WorkGuide,
  majutsu: majutsuGuide as WorkGuide,
  yamanashi: yamanashiGuide as WorkGuide,
  tebukuro: tebukuroGuide as WorkGuide,
  torokko: torokkoGuide as WorkGuide,
  gauche: gaucheGuide as WorkGuide,
  sakuranomori: sakuranomoriGuide as WorkGuide,
  kokoro: kokoroGuide as WorkGuide,
  botchan: botchanGuide as WorkGuide,
  kusamakura: kusamakuraGuide as WorkGuide,
  wagahai: wagahaiGuide as WorkGuide,
  sorekara: sorekaraGuide as WorkGuide,
  shayo: shayoGuide as WorkGuide,
  joseito: joseitoGuide as WorkGuide,
  kakekomiuttae: kakekomiuttaeGuide as WorkGuide,
  kazenomatasaburo: kazenomatasaburoGuide as WorkGuide,
  riryo: riryoGuide as WorkGuide,
  kazetachinu: kazetachinuGuide as WorkGuide,
  chijin: chijinGuide as WorkGuide,
  jusanya: jusanyaGuide as WorkGuide,
  nigorie: nigorieGuide as WorkGuide,
  rogi_sho: rogiShoGuide as WorkGuide,
  momotaro: momotaroGuide as WorkGuide,
  sarukani: sarukaniGuide as WorkGuide,
  akairousoku: akairousokuGuide as WorkGuide,
  akaifune: akaifuneGuide as WorkGuide,
  kimi_shinitamou_koto_nakare: kimiShinitamouKotoNakareGuide as WorkGuide,
  outou: outouGuide as WorkGuide,
  ougonfukei: ougonfukeiGuide as WorkGuide,
  chikukendan: chikukendanGuide as WorkGuide,
  aruahou: aruahouGuide as WorkGuide,
  kitsune: kitsuneGuide as WorkGuide,
  kamifusen: kamifusenGuide as WorkGuide,
  hae: haeGuide as WorkGuide,
  genji_11: genji11Guide as WorkGuide,
  genji_16: genji16Guide as WorkGuide,
  leonardo: leonardoGuide as WorkGuide,
  pascal: pascalGuide as WorkGuide,
  kagaku: kagakuGuide as WorkGuide,
  genji_03: genji03Guide as WorkGuide,
  genji_23: genji23Guide as WorkGuide,
  kanashiki_gangu: kanashikiGanguGuide as WorkGuide,
  genji_17: genji17Guide as WorkGuide,
  genji_25: genji25Guide as WorkGuide,
  soutai: soutaiGuide as WorkGuide,
  genji_24: genji24Guide as WorkGuide,
  genji_26: genji26Guide as WorkGuide,
  genji_20: genji20Guide as WorkGuide,
  genji_33: genji33Guide as WorkGuide,
  genji_29: genji29Guide as WorkGuide,
  genji_01: genji01Guide as WorkGuide,
  genji_07: genji07Guide as WorkGuide,
  genji_19: genji19Guide as WorkGuide,
  genji_14: genji14Guide as WorkGuide,
  genji_31: genji31Guide as WorkGuide,
  genji_02: genji02Guide as WorkGuide,
  genji_21: genji21Guide as WorkGuide,
  ichiaku_no_suna: ichiakuNoSunaGuide as WorkGuide,
  kojin: kojinGuide as WorkGuide,
  omoidenoki: omoidenokiGuide as WorkGuide,
  iki: ikiGuide as WorkGuide,
  mazushiki: mazushikiGuide as WorkGuide,
  bigaku: bigakuGuide as WorkGuide,
  tetsugaku: tetsugakuGuide as WorkGuide,
  gakumon: gakumonGuide as WorkGuide,
  walden: waldenGuide as WorkGuide,
  ai: aiGuide as WorkGuide,
  jikei: jikeiGuide as WorkGuide,
  hojoki: hojokiGuide as WorkGuide,
  hojoki_sato: hojokiSatoGuide as WorkGuide,
  bindume_jigoku: bindumeJigokuGuide as WorkGuide,
  inei_raisan: ineiRaisanGuide as WorkGuide,
  sensou_sekininsha: sensouSekininshaGuide as WorkGuide,
  natsu_no_souretsu: natsuNoSouretsuGuide as WorkGuide,
  yukionna: yukionnaGuide as WorkGuide,
  haru_wa_basha: haruWaBashaGuide as WorkGuide,
  fukin_to_uonomachi: fukinToUonomachiGuide as WorkGuide,
  kawaii_onna: kawaiiOnnaGuide as WorkGuide,
  tsuzumi_kurabe: tsuzumiKurabeGuide as WorkGuide,
  mojika: mojikaGuide as WorkGuide,
  otsuberu: otsuberuGuide as WorkGuide,
  nihon_bunka_shikan: nihonBunkaShikanGuide as WorkGuide,
  yaneura: yaneuraGuide as WorkGuide,
  nogiku_no_haka: nogikuNoHakaGuide as WorkGuide,
  miminashi_hoichi: miminashiHoichiGuide as WorkGuide,
  kuroneko: kuronekoGuide as WorkGuide,
  match_uri: matchUriGuide as WorkGuide,
  natsu_no_hana: natsuNoHanaGuide as WorkGuide,
  inochi_no_shoya: inochiNoShoyaGuide as WorkGuide,
  sakura_no_sono: sakuraNoSonoGuide as WorkGuide,
  danjiki_geinin: danjikiGeininGuide as WorkGuide,
  donguri: donguriGuide as WorkGuide,
  kubikazari: kubikazariGuide as WorkGuide,
  nobara: nobaraGuide as WorkGuide,
  nametokoyama: nametokoyamaGuide as WorkGuide,
  tokatonton: tokatontonGuide as WorkGuide,
  imogayu: imogayuGuide as WorkGuide,
  tensai_kokubou: tensaiKokubouGuide as WorkGuide,
  ningyo_hime: ningyoHimeGuide as WorkGuide,
  gaitou: gaitouGuide as WorkGuide,
  tenshu: tenshuGuide as WorkGuide,
  otsugomori: otsugomoriGuide as WorkGuide,
  taketori: taketoriGuide as WorkGuide,
  tosa_nikki: tosaNikkiGuide as WorkGuide,
  sokuryousen: sokuryousenGuide as WorkGuide,
  hanabi: hanabiGuide as WorkGuide,
  pari_musuko: pariMusukoGuide as WorkGuide,
  hi_ni_owarete: hiNiOwareteGuide as WorkGuide,
  risshun_tamago: risshunTamagoGuide as WorkGuide,
  kondo_kagaku: kondoKagakuGuide as WorkGuide,
  kanei_budo: kaneiBudoGuide as WorkGuide,
  shi_made: shiMadeGuide as WorkGuide,
  sumidagawa: sumidagawaGuide as WorkGuide,
  garasudo: garasudoGuide as WorkGuide,
  hiyorigeta: hiyorigetaGuide as WorkGuide,
};

const ANSWERS: Record<string, WorkAnswers | undefined> = answersData;

/** ひと言でいうとどんな話かと、よくある疑問への答え */
export function getWorkAnswers(workId: string): WorkAnswers | undefined {
  return ANSWERS[workId];
}

export function getWorkGuide(workId: string): WorkGuideView | undefined {
  const g = guides[workId];
  if (!g) return undefined;
  // サイトにない作品は出さない
  const related = g.related.flatMap((r) => {
    const w = works.find((x) => x.work_id === r.work_id);
    return w ? [{ work_id: w.work_id, title: w.title, author: w.author, reading_time_min: w.reading_time_min, reason: r.reason }] : [];
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { sources, ...rest } = g;
  return { ...rest, related };
}

export function getPunchline(punchlineId: string): (Punchline & { work: WorkMeta }) | undefined {
  for (const work of works) {
    const pl = work.punchlines.find((p) => p.id === punchlineId);
    if (pl) return { ...pl, work: stripSections(work) };
  }
  // opening パンチラインを検索
  if (punchlineId.endsWith("-opening")) {
    const openings = getOpeningSentences();
    return openings.find((o) => o.id === punchlineId);
  }
  return undefined;
}

/** 全パンチラインを取得（書きだしパンチライン含む）。中身は使い回し、配列だけ毎回新しくする */
let allPunchlinesCache: (Punchline & { work: WorkMeta })[] | null = null;
export function getAllPunchlines(): (Punchline & { work: WorkMeta })[] {
  if (!allPunchlinesCache) {
    const regular = works.flatMap((work) => {
      const meta = stripSections(work);
      return work.punchlines.map((pl) => ({ ...pl, work: meta }));
    });
    allPunchlinesCache = [...regular, ...getOpeningSentences()];
  }
  return [...allPunchlinesCache];
}

// ---------------------------------------------------------------------------
// 一覧・フィード用の軽いデータ
// 全作品・全一文をまとめて画面に渡すページ（トップ・一文・検索・作品一覧など）で使う。
// あらすじ・一文の背景などの長い文は、それを見せるページでだけ読む。
// ---------------------------------------------------------------------------

function toWorkBrief(w: WorkMeta): WorkBrief {
  const { work_id, title, author, year, reading_time_min, genre, one_line } = w;
  return { work_id, title, author, year, reading_time_min, genre, one_line };
}

/** 作品の行（WorkRow）に要る分だけにする */
export function toWorkRow({ work_id, title, author, reading_time_min }: WorkRowData): WorkRowData {
  return { work_id, title, author, reading_time_min };
}

/** 全作品（軽いデータ） */
export function getAllWorkBriefs(): WorkBrief[] {
  return works.map(toWorkBrief);
}

/** 読みやすく直した一文の、もとの文（一文の id → 原文）。ここにない一文は、原文どおり（scripts/check-sentence-originals.mjs で確かめる） */
const SENTENCE_ORIGINALS: Record<string, string | undefined> = sentenceOriginalsData;

/** 一文のページで使う、画面に要る分だけの一文 */
export function toFeedItem(p: Punchline & { work: WorkMeta }): FeedItem {
  const { id, text, emotion, situation, impact_type, position, work } = p;
  const { work_id, title, author, year, reading_time_min, genre } = work;
  return {
    punchline: {
      id,
      text,
      emotion,
      situation,
      impact_type,
      position,
      ...((hasHaikei(id) ? SENTENCE_ORIGINALS[id] : openingSource(work_id, text)) ? { rewritten: true as const } : {}),
    },
    work: { work_id, title, author, year, reading_time_min, genre },
  };
}

/** 一文のページで次々に見せる全部の一文（/data/feed.json）。作品は番号で指して、同じことを何度も書かない */
export function getFeedData(): FeedData {
  const index = new Map<string, number>();
  const data: FeedData = { works: [], punchlines: [] };
  for (const item of getAllPunchlines().map(toFeedItem)) {
    let w = index.get(item.work.work_id);
    if (w == null) {
      w = data.works.push(item.work) - 1;
      index.set(item.work.work_id, w);
    }
    data.punchlines.push({ ...item.punchline, w });
  }
  return data;
}

/** 読みやすく直した一文と書きだしの、もとの文（/data/genbun.json）。一文の id → もとの文 */
export function getSourceSentences(): Record<string, string> {
  const openings = Object.entries(OPENINGS).flatMap(([workId, o]) => {
    const original = o && openingSource(workId, o.text);
    return original ? [[`${workId}-opening`, original]] : [];
  });
  return { ...sentenceOriginalsData, ...Object.fromEntries(openings) };
}

/** その作品の、読みやすく直した一文の原文。作品ページで一文に並べるのと、「原文」で読んでいるときに一文の場所を探すのに使う */
export function getSentenceOriginalsOf(work: Pick<Work, "punchlines">): Record<string, string> {
  return Object.fromEntries(work.punchlines.flatMap(({ id }) => (SENTENCE_ORIGINALS[id] ? [[id, SENTENCE_ORIGINALS[id]]] : [])));
}

/** その作品の、一文の背景（/data/haikei/<work_id>）。書きだしの一文には、書きだしの解説・原文・作品の一言を入れる */
export function getHaikeiOf(workId: string): Record<string, Haikei> {
  const work = works.find((w) => w.work_id === workId);
  if (!work) return {};
  const data: Record<string, Haikei> = Object.fromEntries(
    work.punchlines.map((p) => [p.id, { explanation: p.explanation, original: SENTENCE_ORIGINALS[p.id], hook: p.hook }]),
  );
  data[`${workId}-opening`] = {
    explanation: OPENING_NOTES[workId] ?? "",
    original: OPENINGS[workId]?.original,
    about: work.one_line,
    hook: "",
  };
  return data;
}

/** 作家の一覧（作品は、行に出す先頭の題名と数だけ） */
export function getAllAuthorBriefs(): AuthorBrief[] {
  return getAllAuthors().map(({ name, info, works }) => ({
    name,
    info,
    titles: works.slice(0, 2).map((w) => w.title),
    count: works.length,
  }));
}

/** 検索のきっかけに出す、一文に多い感情のことば */
export function getTopEmotions(limit: number): string[] {
  const counts = new Map<string, number>();
  for (const { id, emotion } of getAllPunchlines()) {
    // 書きだしの一文には感情が付いていない（「冒頭」とだけ入っている）
    if (emotion && !id.endsWith("-opening")) counts.set(emotion, (counts.get(emotion) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([emotion]) => emotion);
}

/** 指定パンチラインの前後を取得（フィード順） */
export function getAdjacentPunchlines(currentId: string): {
  prev: (Punchline & { work: WorkMeta }) | null;
  next: (Punchline & { work: WorkMeta }) | null;
} {
  const all = getAllPunchlines();
  const idx = all.findIndex((p) => p.id === currentId);
  return {
    prev: idx > 0 ? all[idx - 1] : null,
    next: idx < all.length - 1 ? all[idx + 1] : null,
  };
}

/** 同じ作品の他のパンチラインを取得 */
export function getSiblingPunchlines(
  currentId: string,
  workId: string
): (Punchline & { work: WorkMeta })[] {
  const work = getWork(workId);
  if (!work) return [];
  return work.punchlines
    .filter((p) => p.id !== currentId)
    .map((p) => ({ ...p, work }));
}

/** ランダムにパンチラインを取得（現在のIDを除外） */
export function getRandomPunchlines(
  excludeId: string,
  count: number
): (Punchline & { work: WorkMeta })[] {
  const all = getAllPunchlines().filter((p) => p.id !== excludeId);
  const shuffled = [...all].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

/** 作家情報マスター */
const authorInfoMap = authorsData as Record<string, AuthorInfo>;

/** 作家情報を取得 */
export function getAuthorInfo(name: string): AuthorInfo | undefined {
  return authorInfoMap[name];
}

/** 全作家情報を取得 */
export function getAllAuthors(): { name: string; info: AuthorInfo | undefined; works: WorkMeta[] }[] {
  const map = new Map<string, WorkMeta[]>();
  for (const w of works) {
    const list = map.get(w.author) || [];
    list.push(stripSections(w));
    map.set(w.author, list);
  }
  return Array.from(map.entries())
    .map(([name, ws]) => ({
      name,
      info: authorInfoMap[name],
      // Sort works by work_id for series ordering (e.g., genji_01, genji_02...)
      works: ws.sort((a, b) => a.work_id.localeCompare(b.work_id)),
    }))
    .sort((a, b) => {
      const kanaA = a.info?.name_kana ?? a.name;
      const kanaB = b.info?.name_kana ?? b.name;
      return kanaA.localeCompare(kanaB, "ja");
    });
}

/** ジャンルで作品をフィルタ */
/** 文字数範囲で作品を取得 */
export function getWorksByCharRange(min: number, max: number): WorkMeta[] {
  return works
    .filter((w) => w.char_count >= min && w.char_count <= max)
    .map(stripSections);
}

export function getWorksByGenre(genre: string): WorkMeta[] {
  return works.filter((w) => w.genre === genre).map(stripSections);
}

/** 全ジャンルとその作品数 */
export function getGenreSummary(): { genre: string; count: number; color: string }[] {
  const genreColors: Record<string, string> = {
    "小説": "#74B9FF", "童話": "#FDCB6E", "エッセイ": "#55EFC4",
    "評論・思想": "#A29BFE", "詩・短歌・俳句": "#FD79A8", "戯曲": "#FF9F43",
  };
  const counts: Record<string, number> = {};
  for (const w of works) counts[w.genre] = (counts[w.genre] || 0) + 1;
  return Object.entries(counts)
    .map(([genre, count]) => ({ genre, count, color: genreColors[genre] || "#aaa" }))
    .sort((a, b) => b.count - a.count);
}

/** 作者ごとに作品をグループ化 */
export function getWorksByAuthor(): { author: string; works: WorkMeta[] }[] {
  const map = new Map<string, WorkMeta[]>();
  for (const w of works) {
    const list = map.get(w.author) || [];
    list.push(stripSections(w));
    map.set(w.author, list);
  }
  return Array.from(map.entries())
    .map(([author, ws]) => ({ author, works: ws }))
    .sort((a, b) => b.works.length - a.works.length);
}

/**
 * 手で選んだ書きだし（読みやすくと原文）。題・献辞・目次・人物表などは飛ばし、文の途中で切れない所を選んである。
 * 本文どおりかは scripts/check-openings.mjs で確かめる。ここにない作品は、本文の頭から機械で取る。
 */
const OPENINGS: Record<string, { text: string; original: string } | undefined> = openingsData;

/** 書きだしの一文の短い解説（だれの、どんな場面から始まるのか） */
const OPENING_NOTES: Record<string, string | undefined> = openingNotesData;

/** 各作品の書き出しの一文（中身は使い回し、配列だけ毎回新しくする） */
let openingsCache: (Punchline & { work: WorkMeta })[] | null = null;
export function getOpeningSentences(): (Punchline & { work: WorkMeta })[] {
  if (!openingsCache) openingsCache = buildOpeningSentences();
  return [...openingsCache];
}

/** 書きだしのもとの文。読みやすくと同じなら undefined */
function openingSource(workId: string, text: string): string | undefined {
  const original = OPENINGS[workId]?.original;
  return original && original !== text ? original : undefined;
}

/** その作品の書きだし（原文は、読みやすくと違うときだけ） */
export function getOpeningOf(workId: string): WorkOpening | null {
  const opening = getOpeningSentences().find((p) => p.work.work_id === workId);
  if (!opening) return null;
  const note = OPENING_NOTES[workId];
  return { id: opening.id, text: opening.text, original: openingSource(workId, opening.text), note: note && leadOf(note) };
}

/** 書きだしの一覧。ジャンルごとに、載せている作品の多い作者から。『源氏物語』の帖は最後にまとめる */
export function getOpeningGroups(): OpeningGroup[] {
  const isGenji = (p: { work: WorkMeta }) => p.work.work_id.startsWith("genji_");
  const all = getOpeningSentences();
  const counts = new Map<string, number>();
  for (const w of works) counts.set(w.author, (counts.get(w.author) ?? 0) + 1);
  const order = [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  const groups: { key: string; title: string; note?: string; items: typeof all }[] = getGenreSummary().map(({ genre }, i) => ({
    key: `genre-${i + 1}`,
    title: genre,
    items: all
      .filter((p) => p.work.genre === genre && !isGenji(p))
      .sort((a, b) => order.indexOf(a.work.author) - order.indexOf(b.work.author)),
  }));
  const genji = all.filter(isGenji);
  groups.push({
    key: "genji",
    title: "源氏物語",
    note: `紫式部の古文を与謝野晶子が訳した文を、読みやすく直しています。全五十四帖のうち、${genji.length}帖までを載せています。`,
    items: genji,
  });
  return groups
    .filter((g) => g.items.length > 0)
    .map((g) => ({
      ...g,
      items: g.items.map(({ id, text, work: { work_id, title, author } }) => ({
        id,
        text,
        original: isTranslated(work_id) ? undefined : openingSource(work_id, text),
        title,
        author,
      })),
    }));
}

function buildOpeningSentences(): (Punchline & { work: WorkMeta })[] {
  return works.flatMap((work) => {
    const text = OPENINGS[work.work_id]?.text ?? firstSentenceOf(work);
    if (!text) return [];
    return [{
      id: `${work.work_id}-opening`,
      text,
      emotion: "冒頭",
      situation: "書き出し",
      impact_type: "驚き" as const,
      position: "冒頭" as const,
      context_hint: `${work.title}の書き出し`,
      explanation: "",
      hook: "",
      gradient: work.gradient,
      work: stripSections(work),
    }];
  });
}

/** 本文の頭から、最初の一文を機械で取る */
function firstSentenceOf(work: Work): string {
  const firstSection = work.sections[0];
  if (!firstSection) return "";
  // 書きだしの一文にはふりがなを付けない。読みも、説明のかっこ書きも外す
  let text = dropRubyMarks(firstSection.readable || firstSection.original || "").replace(/（[^（）]*）/g, "").trim();
  // ヘッダー・タイトル行を除去してから本文を抽出
  // markdownヘッダー、作品タイトル、作者名、章番号（一、二...）、「はしがき」等をスキップ
  const lines = text.split("\n");
  const bodyLines: string[] = [];
  let foundBody = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!foundBody) {
      // 空行、markdownヘッダー、短いタイトル行をスキップ
      if (
        trimmed === "" ||
        trimmed.startsWith("#") ||
        trimmed === work.title ||
        trimmed === work.author ||
        trimmed === "はしがき" ||
        /^[一二三四五六七八九十]+$/.test(trimmed) ||
        (/^[一二三四五六七八九十]+\s/.test(trimmed) && trimmed.length < 15)
      ) continue;
      foundBody = true;
    }
    bodyLines.push(line);
  }
  text = bodyLines.join("\n").trim();
  // 最初の句点（。）までを抽出。なければ最初の60文字
  const match = text.match(/^[\s\S]*?。/);
  let opening = match ? match[0].replace(/\n/g, "") : text.replace(/\n/g, "").slice(0, 60);
  // 60字超の場合は最初の読点（、）か60字で切って「……」を付加
  if (opening.length > 60) {
    const commaIdx = opening.indexOf("、", 20);
    if (commaIdx > 0 && commaIdx <= 55) {
      opening = opening.slice(0, commaIdx + 1) + "……";
    } else {
      opening = opening.slice(0, 57) + "……";
    }
  }
  return opening;
}

/**
 * ひとふみのタグを解決する。
 * JSONに明示的な tags があればそれを使い、なければ impact_type / position から自動生成。
 *
 * 新しいテーマを追加するには:
 * 1. 対象のひとふみのJSONに tags: ["新テーマ"] を追加（または既存フィールドからのマッピングを下に追加）
 * 2. SHELF_DEFINITIONS に { title: "棚名", tag: "新テーマ" } を追加
 */
function resolveTags(p: Pick<Punchline, "tags" | "impact_type" | "position">): string[] {
  // 明示的タグをベースにしつつ、棚用タグは常に自動付与する
  const tags: string[] = p.tags && p.tags.length > 0 ? [...p.tags] : [];
  // impact_type からタグを生成
  if (typeof p.impact_type === "string") {
    if (p.impact_type.includes("驚き") && !tags.includes("ハッとする")) tags.push("ハッとする");
    if (p.impact_type.includes("問い") && !tags.includes("考えたくなる")) tags.push("考えたくなる");
    if (p.impact_type.includes("共感") && !tags.includes("共感")) tags.push("共感");
  }
  // position からタグを生成
  if (p.position === "終盤" || p.position === "ラスト" || p.position === "ラスト直前" || p.position === "ラスト手前") {
    if (!tags.includes("クライマックス")) tags.push("クライマックス");
  }
  return tags;
}

/** タグでフィルタしたひとふみを取得 */
export function getPunchlinesByTag(tag: string): (Punchline & { work: WorkMeta })[] {
  return getAllPunchlines().filter((p) => resolveTags(p).includes(tag));
}

/**
 * 棚の定義。テーマを増やすにはここに1行追加するだけ。
 * tag が null の場合は全ひとふみが対象（日替わり棚用）。
 */
const SHELF_DEFINITIONS: { title: string; tag: string | null }[] = [
  { title: "今日のひとふみ", tag: null },
  { title: "ハッとするひとふみ", tag: "ハッとする" },
  { title: "考えたくなるひとふみ", tag: "考えたくなる" },
  { title: "クライマックスのひとふみ", tag: "クライマックス" },
];

export function getAutoShelves(): AutoShelf[] {
  // 書きだしのひとふみ（冒頭）は棚から除外
  const all = getAllPunchlines().filter((p) => p.position !== "冒頭");

  return SHELF_DEFINITIONS.map((def) => ({
    title: def.title,
    punchlines: def.tag ? all.filter((p) => resolveTags(p).includes(def.tag!)) : all,
  }));
}

/** トップの一文の棚のうち、テーマのあるもの（ハッとする・考えたくなる・クライマックス） */
export function getThemeShelves(): AutoShelf[] {
  const themed = new Set(SHELF_DEFINITIONS.filter((def) => def.tag).map((def) => def.title));
  return getAutoShelves().filter((shelf) => themed.has(shelf.title));
}
