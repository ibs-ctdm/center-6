/*
 * k-datepicker.js — ตัวเลือกวันที่ / วันและเวลา / เวลา (ไม่ต้องใช้ jQuery)
 * รุ่นไม่พึ่งไลบรารีของ k-datepicker ของเว็บ 115khunyai (หน้าตาและวิธีใช้แบบเดียวกับ DateTimePicker ของ vstarproject)
 *
 * วิธีใช้ (ช่อง input เดิมยังอยู่ ชื่อ/id เดิม — สคริปต์ของหน้ายังอ่านค่าและรับ event input/change ได้เหมือนเดิม):
 *   <div class="k-dp" data-mode="date|datetime|time" data-label="วันเกิด">
 *     <input type="text" class="k-dp-input" name="..." id="..." tabindex="-1" aria-hidden="true" autocomplete="off">
 *     <span class="k-dp-slot"></span>
 *   </div>
 *
 * ตัวเลือกบน <div class="k-dp">:
 *   data-min / data-max   วันแรก / วันสุดท้ายที่เลือกได้ ("2026-12-03") เปลี่ยนค่าทีหลังได้
 *   data-view="years"     ยังไม่มีค่า → เปิดที่หน้าเลือกปี (เช่น วันเกิด)
 *   data-locale="th|ja"   ภาษาของปุ่มและแผง (ไม่ใส่ = ตาม <html lang>: ja → ญี่ปุ่น · อื่น ๆ → ไทย)
 *   data-era="be|ce"      ปีที่แสดง พ.ศ. / ค.ศ. (ไม่ใส่ = ไทย พ.ศ. · ญี่ปุ่น ค.ศ.) — ตั้งทั้งหน้าได้ที่ <html data-kdp-era="ce">
 *   data-inline           แสดงปฏิทินค้างไว้ในหน้า (โหมด date) เลือกวันแล้วมีผลทันที
 *   คลาส k-dp-sm          ช่องเตี้ย
 *
 * ค่าในช่องเป็นปี ค.ศ. เสมอ: date = "2026-12-03" · datetime = "2026-12-03 09:00" · time = "09:00"
 *   (ใส่ data-format="T" ให้ datetime เป็น "2026-12-03T09:00" แบบช่อง datetime-local เดิม)
 * เขียนค่าและส่ง event input + change "ครั้งเดียว และเฉพาะเมื่อค่าเปลี่ยนจริง" ตอนกดตกลง / คลิกนอกแผง / เลือกวันในโหมด date / ล้าง
 * กด Esc = ปิดโดยไม่เปลี่ยนค่า · ช่องที่ disabled หรือ readonly กดเปิดไม่ได้
 * ช่องที่สร้างทีหลังขึ้นเอง (MutationObserver) · เรียก KDatePicker.refresh() ได้ถ้าต้องการ
 */
(function () {
	'use strict'
	if (window.KDatePicker) return

	var MINUTE_STEP = 5

	var TH_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']
	var TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
	var TH_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
	var JA_DAYS = ['日', '月', '火', '水', '木', '金', '土']

	function pad(n) { return (n < 10 ? '0' : '') + n }

	function thai(era) {
		var ce = era === 'ce'
		var eraName = ce ? 'ค.ศ.' : 'พ.ศ.'
		function yr(y) { return ce ? y : y + 543 }
		return {
			lang: 'th',
			weekMin: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'],
			monthShort: TH_MONTHS_SHORT,
			year: yr,
			what: { date: 'วันที่', datetime: 'วันและเวลา', time: 'เวลา' },
			placeholder: { date: 'เลือกวันที่', datetime: 'เลือกวันและเวลา', time: 'เลือกเวลา' },
			pleaseChoose: function (mode) { return 'กรุณา' + this.placeholder[mode] },
			clearLabel: function (what) { return 'ล้าง' + what },
			daysHeading: function (y, m) { return TH_MONTHS[m] + ' ' + yr(y) },
			monthsHeading: function (y) { return eraName + ' ' + yr(y) },
			yearsHeading: function (a, b) { return eraName + ' ' + yr(a) + '–' + yr(b) },
			pickMonthOrYear: ' — เลือกเดือนหรือปี',
			pickYear: ' — เลือกปี',
			nav: { pm: 'เดือนก่อน', nm: 'เดือนถัดไป', py: 'ปีก่อน', ny: 'ปีถัดไป', pys: 'ปีก่อนหน้า', nys: 'ปีถัดไป' },
			dayLabel: function (y, m, d, dow) { return 'วัน' + TH_DAYS[dow] + 'ที่ ' + d + ' ' + TH_MONTHS[m] + ' ' + yr(y) },
			time: function (t) { return t + ' น.' },
			long: function (y, m, d, dow, t) { return TH_DAYS[dow] + ' ' + d + ' ' + TH_MONTHS_SHORT[m] + ' ' + yr(y) + (t ? ' · ' + t + ' น.' : '') },
			// พ.ศ. ย่อเป็น 2 หลัก (69) อ่านง่ายในช่องแคบ · ค.ศ. คงเต็ม (คนไทยอ่านปี ค.ศ. 2 หลักแล้วสับสน)
			short: function (y, m, d, dow, t) { return d + ' ' + TH_MONTHS_SHORT[m] + ' ' + (ce ? yr(y) : String(yr(y)).slice(-2)) + (t ? ' · ' + t : '') },
			spoken: function (y, m, d, dow, t) { return 'วัน' + TH_DAYS[dow] + 'ที่ ' + d + ' ' + TH_MONTHS[m] + ' ' + (ce ? 'ค.ศ. ' : '') + yr(y) + (t ? ' เวลา ' + t + ' น.' : '') },
			hourLabel: function (h) { return h + ' นาฬิกา' },
			minuteLabel: function (m) { return m + ' นาที' },
			timeHead: { time: ['ชั่วโมง', 'นาที'], datetime: 'เวลา' },
			hours: 'ชั่วโมง', minutes: 'นาที',
			quick: { now: 'ตอนนี้', today: 'วันนี้', tomorrow: 'พรุ่งนี้' },
			clear: 'ล้าง', ok: 'ตกลง',
		}
	}

	function japanese() {
		return {
			lang: 'ja',
			weekMin: JA_DAYS,
			monthShort: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
			year: function (y) { return y },
			what: { date: '日付', datetime: '日時', time: '時刻' },
			placeholder: { date: '日付を選択', datetime: '日時を選択', time: '時刻を選択' },
			pleaseChoose: function (mode) { return this.what[mode] + 'を選択してください' },
			clearLabel: function (what) { return what + 'をクリア' },
			daysHeading: function (y, m) { return y + '年 ' + (m + 1) + '月' },
			monthsHeading: function (y) { return y + '年' },
			yearsHeading: function (a, b) { return a + '–' + b + '年' },
			pickMonthOrYear: '（月・年を選択）',
			pickYear: '（年を選択）',
			nav: { pm: '前の月', nm: '次の月', py: '前の年', ny: '次の年', pys: '前の12年', nys: '次の12年' },
			dayLabel: function (y, m, d, dow) { return y + '年' + (m + 1) + '月' + d + '日（' + JA_DAYS[dow] + '）' },
			time: function (t) { return t },
			long: function (y, m, d, dow, t) { return y + '年' + (m + 1) + '月' + d + '日（' + JA_DAYS[dow] + '）' + (t ? ' ' + t : '') },
			short: function (y, m, d, dow, t) { return y + '/' + (m + 1) + '/' + d + (t ? ' ' + t : '') },
			spoken: function (y, m, d, dow, t) { return y + '年' + (m + 1) + '月' + d + '日 ' + JA_DAYS[dow] + '曜日' + (t ? ' ' + t : '') },
			hourLabel: function (h) { return h + '時' },
			minuteLabel: function (m) { return m + '分' },
			timeHead: { time: ['時', '分'], datetime: '時刻' },
			hours: '時', minutes: '分',
			quick: { now: '今', today: '今日', tomorrow: '明日' },
			clear: 'クリア', ok: '決定',
		}
	}

	var localeCache = {}
	function localeOf(wrap) {
		var html = document.documentElement
		var lang = wrap.getAttribute('data-locale') || html.getAttribute('data-kdp-locale') || (/^ja/i.test(html.lang || '') ? 'ja' : 'th')
		lang = lang === 'ja' ? 'ja' : 'th'
		var era = wrap.getAttribute('data-era') || html.getAttribute('data-kdp-era') || (lang === 'ja' ? 'ce' : 'be')
		var key = lang + '-' + era
		if (!localeCache[key]) localeCache[key] = lang === 'ja' ? japanese() : thai(era)
		return localeCache[key]
	}

	// ไอคอนแบบ SVG ในตัว (ไม่ต้องโหลดชุดไอคอนของเว็บ)
	function svg(path) { return '<svg class="k-dp-ic" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>' }
	var ICON = {
		date: svg('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16M8 15h2v2H8z"/>'),
		datetime: svg('<path d="M11.8 21H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4M16 3v4M8 3v4M4 11h11"/><circle cx="18" cy="18" r="4"/><path d="M18 16.5V18l.8.8"/>'),
		time: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'),
		x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
		left: svg('<path d="m15 6-6 6 6 6"/>'),
		right: svg('<path d="m9 6 6 6-6 6"/>'),
		down: svg('<path d="m6 9 6 6 6-6"/>'),
	}

	function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
	function empty() { return { y: null, m: null, d: null, h: null, mi: null } }
	function dayKey(y, m, d) { return y * 10000 + (m + 1) * 100 + d }
	function modeOf(wrap) {
		var mode = wrap.getAttribute('data-mode')
		return mode === 'datetime' || mode === 'time' ? mode : 'date'
	}

	// อ่านค่าแบบยืดหยุ่น ("2026-12-03", "2026-12-03 09:00:00", "2026-12-03T09:00", "08:30:00") — อ่านไม่ออก = ยังไม่ได้เลือก
	function parse(value, mode) {
		var s = empty()
		value = value || ''
		if (mode !== 'time') {
			var dm = /(\d{4})-(\d{2})-(\d{2})/.exec(value)
			if (!dm || dm[1] === '0000') return s
			if (new Date(+dm[1], +dm[2] - 1, +dm[3]).getMonth() !== +dm[2] - 1) return s
			s.y = +dm[1]; s.m = +dm[2] - 1; s.d = +dm[3]
		}
		if (mode !== 'date') {
			var tm = (mode === 'time' ? /(\d{1,2}):(\d{2})/ : /[T ](\d{1,2}):(\d{2})/).exec(value)
			if (tm && +tm[1] < 24 && +tm[2] < 60) { s.h = +tm[1]; s.mi = +tm[2] }
		}
		return s
	}

	function picked(s, mode) { return mode === 'time' ? s.h !== null : s.y !== null }

	function format(s, mode, wrap) {
		if (!picked(s, mode)) return ''
		var time = pad(s.h === null ? 0 : s.h) + ':' + pad(s.mi === null ? 0 : s.mi)
		if (mode === 'time') return time
		var date = s.y + '-' + pad(s.m + 1) + '-' + pad(s.d)
		if (mode !== 'datetime') return date
		return date + (wrap && wrap.getAttribute('data-format') === 'T' ? 'T' : ' ') + time
	}

	function texts(s, mode, L) {
		if (!picked(s, mode)) return null
		var time = mode === 'date' ? '' : pad(s.h === null ? 0 : s.h) + ':' + pad(s.mi === null ? 0 : s.mi)
		if (mode === 'time') return { long: L.time(time), short: L.time(time), spoken: L.time(time) }
		var dow = new Date(s.y, s.m, s.d).getDay()
		return { long: L.long(s.y, s.m, s.d, dow, time), short: L.short(s.y, s.m, s.d, dow, time), spoken: L.spoken(s.y, s.m, s.d, dow, time) }
	}

	function limit(wrap, name) {
		var s = parse(wrap.getAttribute(name), 'date')
		return s.y === null ? null : dayKey(s.y, s.m, s.d)
	}

	function today() {
		var n = new Date()
		return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() }
	}

	// เวลาตั้งต้นเมื่อเลือกวันครั้งแรก = เวลาตอนนี้ ปัดเป็นช่วง 5 นาที
	function nowRounded() {
		var n = new Date()
		var mi = Math.round(n.getMinutes() / MINUTE_STEP) * MINUTE_STEP
		return { h: n.getHours(), mi: mi === 60 ? 55 : mi }
	}

	function each(list, fn) { Array.prototype.forEach.call(list, fn) }

	// ---------- ปุ่มของแต่ละช่อง ----------

	var nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')

	// ค่าในช่องอาจถูกเปลี่ยนจากที่อื่น (Vue โหลดข้อมูลใหม่ · สคริปต์ของหน้าใส่ค่า) ป้ายบนปุ่มต้องเปลี่ยนตามทุกครั้ง
	function watchValue(input) {
		if (input._kdpWatched) return
		input._kdpWatched = true
		Object.defineProperty(input, 'value', {
			configurable: true,
			get: function () { return nativeValue.get.call(this) },
			set: function (v) {
				nativeValue.set.call(this, v)
				var wrap = this.closest('.k-dp')
				if (wrap) label(wrap)
			},
		})
	}

	function locked(input) { return input.disabled || input.readOnly }

	function label(wrap) {
		var input = wrap.querySelector('.k-dp-input')
		if (!input) return
		var mode = modeOf(wrap)
		var L = localeOf(wrap)
		var s = parse(input.value, mode)
		var t = texts(s, mode, L)
		if (t) setInvalid(wrap, false)
		wrap.classList.toggle('has-value', !!t)

		var inline = wrap._kdpInline
		if (inline) {
			if (format(inline.s, mode) !== format(s, mode)) {
				inline.s = s
				if (s.y !== null) { inline.shownY = s.y; inline.shownM = s.m }
				inline.view = 'days'
				render(inline)
			}
			return
		}

		var btn = wrap.querySelector('.k-dp-btn')
		if (!btn) return
		var what = wrap.getAttribute('data-label') || L.what[mode]
		var html = t
			? '<span class="k-dp-long">' + esc(t.long) + '</span><span class="k-dp-short">' + esc(t.short) + '</span>'
			: '<span class="k-dp-placeholder">' + esc(L.placeholder[mode]) + '</span>'
		var text = btn.querySelector('.k-dp-text')
		if (text.innerHTML !== html) text.innerHTML = html
		btn.setAttribute('aria-label', what + ': ' + (t ? t.spoken : L.placeholder[mode]))
		btn.disabled = locked(input)
		var clear = wrap.querySelector('.k-dp-clear')
		clear.hidden = !t || locked(input) || input.required
		clear.setAttribute('aria-label', L.clearLabel(what))
	}

	function setInvalid(wrap, on) {
		wrap.classList.toggle('is-invalid', on)
		var error = wrap.querySelector('.k-dp-error')
		if (error) error.hidden = !on
	}

	function enhance(wrap) {
		var input = wrap.querySelector('.k-dp-input')
		var slot = wrap.querySelector('.k-dp-slot')
		if (!input || !slot) return
		var mode = modeOf(wrap)
		var L = localeOf(wrap)
		// ดูจาก property ไม่ใช่จากเนื้อหาใน slot: ถ้า Vue วาด DOM ใหม่ จะคัดลอก HTML มาแต่ไม่มีตัวรับ event ติดมา — ต้องสร้างใหม่
		if (!slot._kdpBuilt) {
			slot._kdpBuilt = true
			slot.innerHTML = ''
			if (wrap.hasAttribute('data-inline')) {
				var el = document.createElement('div')
				slot.appendChild(el)
				wrap._kdpInline = newState(wrap, el, true)
				render(wrap._kdpInline)
			} else {
				wrap._kdpInline = null
				slot.innerHTML = '<button type="button" class="k-dp-btn" aria-haspopup="dialog" aria-expanded="false">'
					+ ICON[mode] + '<span class="k-dp-text" aria-hidden="true"></span></button>'
					+ '<button type="button" class="k-dp-clear" hidden>' + ICON.x + '</button>'
					+ '<div class="k-dp-error" hidden>' + esc(L.pleaseChoose(mode)) + '</div>'
			}
		}
		watchValue(input)
		label(wrap)
	}

	function enhanceAll() {
		each(document.querySelectorAll('.k-dp'), enhance)
	}

	// เขียนค่าลงช่อง + แจ้งสคริปต์ของหน้า (addEventListener / jQuery / v-model) — เฉพาะเมื่อค่าเปลี่ยนจริง (เทียบถึงระดับนาที)
	function commit(wrap, s) {
		var input = wrap.querySelector('.k-dp-input')
		var mode = modeOf(wrap)
		var next = format(s, mode, wrap)
		if (format(s, mode) === format(parse(input.value, mode), mode)) return
		input.value = next
		input.dispatchEvent(new Event('input', { bubbles: true }))
		input.dispatchEvent(new Event('change', { bubbles: true }))
	}

	// ---------- แผงเลือก ----------

	var open = null // แผงลอยที่เปิดอยู่ (มีได้ทีละแผง)

	function clampShown(wrap, t) {
		// ยังไม่มีค่า และวันนี้อยู่นอกช่วงที่เลือกได้ → เปิดที่เดือนที่ใกล้ที่สุดที่เลือกได้
		var min = parse(wrap.getAttribute('data-min'), 'date'), max = parse(wrap.getAttribute('data-max'), 'date')
		var key = dayKey(t.y, t.m, t.d)
		if (max.y !== null && key > dayKey(max.y, max.m, max.d)) return { y: max.y, m: max.m }
		if (min.y !== null && key < dayKey(min.y, min.m, min.d)) return { y: min.y, m: min.m }
		return { y: t.y, m: t.m }
	}

	function newState(wrap, el, inline) {
		var mode = modeOf(wrap)
		var s = parse(wrap.querySelector('.k-dp-input').value, mode)
		var start = s.y === null ? clampShown(wrap, today()) : { y: s.y, m: s.m }
		var st = { wrap: wrap, el: el, inline: inline, mode: mode, L: localeOf(wrap), s: s, view: 'days', shownY: start.y, shownM: start.m, yearPage: 0 }
		if (s.y === null && wrap.getAttribute('data-view') === 'years' && mode !== 'time') {
			st.view = 'years'
			st.yearPage = start.y
		}
		el._kdp = st
		el.className = 'k-dp-panel k-dp-panel-' + mode + (inline ? ' k-dp-inline' : '')
		el.setAttribute('lang', st.L.lang)
		el.addEventListener('click', onPanelClick)
		el.addEventListener('keydown', onPanelKey)
		return st
	}

	function inRange(st, y, m, d) {
		var key = dayKey(y, m, d)
		var min = limit(st.wrap, 'data-min'), max = limit(st.wrap, 'data-max')
		return !((min !== null && key < min) || (max !== null && key > max))
	}

	function yearInRange(st, y) {
		var min = limit(st.wrap, 'data-min'), max = limit(st.wrap, 'data-max')
		return !((min !== null && dayKey(y, 11, 31) < min) || (max !== null && dayKey(y, 0, 1) > max))
	}
	function monthInRange(st, y, m) {
		var min = limit(st.wrap, 'data-min'), max = limit(st.wrap, 'data-max')
		return !((min !== null && dayKey(y, m, 31) < min) || (max !== null && dayKey(y, m, 1) > max))
	}

	function setDate(st, y, m, d) {
		var date = new Date(y, m, d)
		st.s.y = date.getFullYear(); st.s.m = date.getMonth(); st.s.d = date.getDate()
		if (st.mode === 'datetime' && st.s.h === null) {
			var t = nowRounded()
			st.s.h = t.h; st.s.mi = t.mi
		}
		st.shownY = st.s.y; st.shownM = st.s.m
		st.view = 'days'
	}

	function navHead(prevAct, nextAct, prevLabel, nextLabel, middle) {
		return '<div class="k-dp-nav">'
			+ '<button type="button" class="k-dp-navbtn" data-act="' + prevAct + '" aria-label="' + esc(prevLabel) + '">' + ICON.left + '</button>'
			+ middle
			+ '<button type="button" class="k-dp-navbtn" data-act="' + nextAct + '" aria-label="' + esc(nextLabel) + '">' + ICON.right + '</button>'
			+ '</div>'
	}

	function daysHtml(st) {
		var L = st.L
		var t = today()
		var heading = L.daysHeading(st.shownY, st.shownM)
		var html = navHead('prev-month', 'next-month', L.nav.pm, L.nav.nm,
			'<button type="button" class="k-dp-heading" data-act="months" aria-label="' + esc(heading + L.pickMonthOrYear) + '">' + esc(heading) + ' ' + ICON.down + '</button>')
		html += '<div class="k-dp-week">'
		for (var w = 0; w < 7; w++) html += '<span>' + L.weekMin[w] + '</span>'
		html += '</div><div class="k-dp-days">'
		var start = new Date(st.shownY, st.shownM, 1)
		start.setDate(1 - start.getDay())
		for (var i = 0; i < 42; i++) {
			var date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
			var y = date.getFullYear(), m = date.getMonth(), d = date.getDate()
			var cls = 'k-dp-day'
			if (m !== st.shownM) cls += ' is-outside'
			if (y === t.y && m === t.m && d === t.d) cls += ' is-today'
			var selected = y === st.s.y && m === st.s.m && d === st.s.d
			if (selected) cls += ' is-selected'
			html += '<button type="button" class="' + cls + '" data-act="day" data-y="' + y + '" data-m="' + m + '" data-d="' + d + '"'
				+ ' aria-label="' + esc(L.dayLabel(y, m, d, date.getDay())) + '"'
				+ (selected ? ' aria-pressed="true"' : '') + (inRange(st, y, m, d) ? '' : ' disabled') + '>' + d + '</button>'
		}
		return html + '</div>'
	}

	function monthsHtml(st) {
		var L = st.L
		var heading = L.monthsHeading(st.shownY)
		var html = navHead('prev-year', 'next-year', L.nav.py, L.nav.ny,
			'<button type="button" class="k-dp-heading" data-act="years" aria-label="' + esc(heading + L.pickYear) + '">' + esc(heading) + ' ' + ICON.down + '</button>')
		html += '<div class="k-dp-grid">'
		for (var m = 0; m < 12; m++) {
			html += '<button type="button" class="k-dp-cell' + (m === st.shownM ? ' is-selected' : '') + '" data-act="month" data-m="' + m + '"'
				+ (monthInRange(st, st.shownY, m) ? '' : ' disabled') + '>' + L.monthShort[m] + '</button>'
		}
		return html + '</div>'
	}

	function yearsHtml(st) {
		var L = st.L
		var first = st.yearPage - 5
		var html = navHead('prev-years', 'next-years', L.nav.pys, L.nav.nys,
			'<span class="k-dp-heading is-static">' + esc(L.yearsHeading(first, first + 11)) + '</span>')
		html += '<div class="k-dp-grid">'
		for (var i = 0; i < 12; i++) {
			var y = first + i
			html += '<button type="button" class="k-dp-cell' + (y === st.shownY ? ' is-selected' : '') + '" data-act="year" data-y="' + y + '"'
				+ (yearInRange(st, y) ? '' : ' disabled') + '>' + L.year(y) + '</button>'
		}
		return html + '</div>'
	}

	function timeHtml(st) {
		var L = st.L
		var minutes = []
		for (var v = 0; v < 60; v += MINUTE_STEP) minutes.push(v)
		// นาทีที่บันทึกไว้แล้วแต่ไม่ลงช่วง 5 นาที (เช่น 14:07) ต้องเห็นว่าถูกเลือกอยู่
		if (st.s.mi !== null && minutes.indexOf(st.s.mi) < 0) {
			minutes.push(st.s.mi)
			minutes.sort(function (a, b) { return a - b })
		}
		var head = st.mode === 'time' ? '<span>' + L.timeHead.time[0] + '</span><span>' + L.timeHead.time[1] + '</span>' : '<span>' + L.timeHead.datetime + '</span>'
		var html = '<div class="k-dp-time"><div class="k-dp-time-head">' + head + '</div><div class="k-dp-cols">'
		html += '<div class="k-dp-col" data-col="h" role="group" aria-label="' + L.hours + '">'
		for (var h = 0; h < 24; h++) {
			html += '<button type="button" class="k-dp-t' + (h === st.s.h ? ' is-selected' : '') + '" data-act="hour" data-v="' + h + '" aria-label="' + L.hourLabel(h) + '"' + (h === st.s.h ? ' aria-pressed="true"' : '') + '>' + pad(h) + '</button>'
		}
		html += '</div><div class="k-dp-col" data-col="m" role="group" aria-label="' + L.minutes + '">'
		minutes.forEach(function (mi) {
			html += '<button type="button" class="k-dp-t' + (mi === st.s.mi ? ' is-selected' : '') + '" data-act="minute" data-v="' + mi + '" aria-label="' + L.minuteLabel(mi) + '"' + (mi === st.s.mi ? ' aria-pressed="true"' : '') + '>' + pad(mi) + '</button>'
		})
		return html + '</div></div></div>'
	}

	// ให้ชั่วโมง/นาทีที่เลือกอยู่กลางคอลัมน์ (ยังไม่เลือก = เวลาตอนนี้)
	function scrollTimes(st, smooth) {
		var fallback = nowRounded()
		var want = { h: st.s.h === null ? fallback.h : st.s.h, m: st.s.mi === null ? fallback.mi : st.s.mi }
		each(st.el.querySelectorAll('.k-dp-col'), function (col) {
			var on = col.querySelector('[data-v="' + want[col.getAttribute('data-col')] + '"]')
			if (!on) return
			var top = on.offsetTop - col.clientHeight / 2 + on.offsetHeight / 2
			if (smooth && col.scrollTo) col.scrollTo({ top: top, behavior: 'smooth' })
			else col.scrollTop = top
		})
	}

	function quickList(st) {
		if (st.mode === 'time') return []
		var t = today()
		var Q = st.L.quick
		var list = st.mode === 'datetime'
			? [['now', Q.now, 0], ['today', Q.today, 0]]
			: [['today', Q.today, 0], ['tomorrow', Q.tomorrow, 1]]
		return list.filter(function (q) {
			var date = new Date(t.y, t.m, t.d + q[2])
			return inRange(st, date.getFullYear(), date.getMonth(), date.getDate())
		})
	}

	function render(st, focusSelector) {
		var keep = {}
		each(st.el.querySelectorAll('.k-dp-col'), function (col) { keep[col.getAttribute('data-col')] = col.scrollTop })

		var L = st.L
		var html = ''
		var quick = quickList(st)
		if (quick.length) {
			html += '<div class="k-dp-quick">'
			quick.forEach(function (q) { html += '<button type="button" class="k-dp-chip" data-act="quick" data-q="' + q[0] + '">' + q[1] + '</button>' })
			html += '</div>'
		}
		html += '<div class="k-dp-body">'
		if (st.mode !== 'time') html += '<div class="k-dp-cal">' + (st.view === 'months' ? monthsHtml(st) : st.view === 'years' ? yearsHtml(st) : daysHtml(st)) + '</div>'
		if (st.mode !== 'date') html += timeHtml(st)
		html += '</div>'
		if (!st.inline) {
			var t = texts(st.s, st.mode, L)
			var input = st.wrap.querySelector('.k-dp-input')
			html += '<div class="k-dp-foot"><p class="k-dp-spoken">' + (st.mode === 'date' ? '' : esc(t ? t.spoken : L.placeholder[st.mode])) + '</p><div class="k-dp-actions">'
			if (t && !input.required) html += '<button type="button" class="k-dp-ghost" data-act="clear">' + L.clear + '</button>'
			html += '<button type="button" class="k-dp-ok" data-act="ok">' + L.ok + '</button></div></div>'
		}
		st.el.innerHTML = html

		each(st.el.querySelectorAll('.k-dp-col'), function (col) {
			var c = col.getAttribute('data-col')
			if (c in keep) col.scrollTop = keep[c]
		})
		if (focusSelector) {
			var el = st.el.querySelector(focusSelector)
			if (el) el.focus({ preventScroll: true })
		}
	}

	function place() {
		if (!open) return
		var rect = open.wrap.getBoundingClientRect()
		var pw = open.el.offsetWidth, ph = open.el.offsetHeight
		var vw = document.documentElement.clientWidth, vh = window.innerHeight
		var gap = 6, edge = 12
		var left = Math.max(edge, Math.min(rect.left, vw - pw - edge))
		var top = rect.bottom + gap
		if (top + ph > vh - edge) {
			top = rect.top - gap - ph >= edge ? rect.top - gap - ph : Math.max(edge, vh - ph - edge)
		}
		open.el.style.left = left + 'px'
		open.el.style.top = top + 'px'
	}

	function show(wrap) {
		if (open) close(true)
		if (locked(wrap.querySelector('.k-dp-input'))) return
		var st = newState(wrap, document.createElement('div'), false)
		st.el.setAttribute('role', 'dialog')
		st.el.setAttribute('aria-label', wrap.getAttribute('data-label') || st.L.what[st.mode])
		open = st
		// อยู่ใน modal / offcanvas / <dialog> → วางแผงไว้ข้างในด้วย ไม่งั้น focus trap จะดึงโฟกัสกลับ
		var host = wrap.closest('dialog, .offcanvas, .modal, [data-kdp-host]') || document.body
		host.appendChild(st.el)
		render(st)
		place()
		scrollTimes(st, false)
		wrap.classList.add('is-open')
		wrap.querySelector('.k-dp-btn').setAttribute('aria-expanded', 'true')
		var focus = st.el.querySelector('.k-dp-day.is-selected:not(:disabled)') || st.el.querySelector('.k-dp-day.is-today:not(:disabled)')
			|| st.el.querySelector('.k-dp-day:not(.is-outside):not(:disabled)') || st.el.querySelector('.k-dp-cell.is-selected:not(:disabled)')
			|| st.el.querySelector('.k-dp-cell:not(:disabled)') || st.el.querySelector('.k-dp-t.is-selected') || st.el.querySelector('.k-dp-ok')
		if (focus) focus.focus({ preventScroll: true })
	}

	function close(save, refocus) {
		if (!open) return
		var st = open
		open = null
		if (st.el.parentNode) st.el.parentNode.removeChild(st.el)
		st.wrap.classList.remove('is-open')
		var btn = st.wrap.querySelector('.k-dp-btn')
		if (btn) {
			btn.setAttribute('aria-expanded', 'false')
			if (refocus) btn.focus({ preventScroll: true })
		}
		if (save && document.body.contains(st.wrap)) commit(st.wrap, st.s)
	}

	// เลือกวันเสร็จ: โหมด date ปิดแผงและบันทึกทันที · ปฏิทินค้างในหน้าบันทึกทันทีแต่ไม่ปิด · datetime รอกดตกลง
	function afterDate(st) {
		if (st.inline) {
			commit(st.wrap, st.s)
			render(st, '.k-dp-day.is-selected')
		} else if (st.mode === 'date') {
			close(true, true)
		} else {
			render(st, '.k-dp-day.is-selected')
			scrollTimes(st, true)
		}
	}

	function onPanelClick(e) {
		var st = this._kdp
		var el = e.target.closest('[data-act]')
		if (!el || !st || el.disabled) return
		var act = el.getAttribute('data-act')
		var v = +el.getAttribute('data-v')
		var t = today()
		if (act === 'day') {
			setDate(st, +el.getAttribute('data-y'), +el.getAttribute('data-m'), +el.getAttribute('data-d'))
			afterDate(st)
		} else if (act === 'hour' || act === 'minute') {
			if (st.mode === 'datetime' && st.s.y === null) setDate(st, t.y, t.m, t.d)
			if (act === 'hour') { st.s.h = v; if (st.s.mi === null) st.s.mi = 0 }
			else { st.s.mi = v; if (st.s.h === null) st.s.h = nowRounded().h }
			render(st, '.k-dp-t[data-act="' + act + '"][data-v="' + v + '"]')
		} else if (act === 'quick') {
			var q = el.getAttribute('data-q')
			if (q === 'now') { var n = new Date(); st.s.h = n.getHours(); st.s.mi = n.getMinutes() }
			setDate(st, t.y, t.m, t.d + (q === 'tomorrow' ? 1 : 0))
			afterDate(st)
		} else if (act === 'prev-month' || act === 'next-month') {
			var moved = new Date(st.shownY, st.shownM + (act === 'next-month' ? 1 : -1), 1)
			st.shownY = moved.getFullYear(); st.shownM = moved.getMonth()
			render(st, '[data-act="' + act + '"]')
		} else if (act === 'prev-year' || act === 'next-year') {
			st.shownY += act === 'next-year' ? 1 : -1
			render(st, '[data-act="' + act + '"]')
		} else if (act === 'prev-years' || act === 'next-years') {
			st.yearPage += act === 'next-years' ? 12 : -12
			render(st, '[data-act="' + act + '"]')
		} else if (act === 'months') {
			st.view = 'months'
			render(st, '.k-dp-cell.is-selected')
		} else if (act === 'years') {
			st.yearPage = st.shownY
			st.view = 'years'
			render(st, '.k-dp-cell.is-selected')
		} else if (act === 'year') {
			st.shownY = +el.getAttribute('data-y')
			st.view = 'months'
			render(st, '.k-dp-cell.is-selected:not(:disabled)')
		} else if (act === 'month') {
			st.shownM = +el.getAttribute('data-m')
			st.view = 'days'
			render(st, '.k-dp-heading')
		} else if (act === 'clear') {
			st.s = empty()
			close(true, true)
		} else if (act === 'ok') {
			close(true, true)
		}
		if (open === st) place()
	}

	function onPanelKey(e) {
		var st = this._kdp
		if (!st) return
		if (e.key === 'Escape' && !st.inline) {
			e.preventDefault()
			e.stopPropagation()
			return close(false, true)
		}
		// ลูกศรเลื่อนวันในปฏิทิน
		var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
		var day = e.target.closest('.k-dp-day')
		if (!step || !day) return
		e.preventDefault()
		var date = new Date(+day.getAttribute('data-y'), +day.getAttribute('data-m'), +day.getAttribute('data-d') + step)
		if (!inRange(st, date.getFullYear(), date.getMonth(), date.getDate())) return
		if (date.getMonth() !== st.shownM || date.getFullYear() !== st.shownY) {
			st.shownY = date.getFullYear(); st.shownM = date.getMonth()
			render(st)
		}
		var target = st.el.querySelector('.k-dp-day[data-y="' + date.getFullYear() + '"][data-m="' + date.getMonth() + '"][data-d="' + date.getDate() + '"]')
		if (target) target.focus({ preventScroll: true })
	}

	// ---------- ผูกกับหน้า (ผูกที่ document เพราะหน้าอาจสร้าง DOM ใหม่ได้ทุกเมื่อ) ----------

	document.addEventListener('click', function (e) {
		var btn = e.target.closest && e.target.closest('.k-dp-btn, .k-dp-clear')
		if (!btn) return
		var wrap = btn.closest('.k-dp')
		if (!wrap) return
		if (btn.classList.contains('k-dp-btn')) {
			if (open && open.wrap === wrap) close(true, true)
			else show(wrap)
		} else {
			if (open && open.wrap === wrap) close(false)
			commit(wrap, empty())
			wrap.querySelector('.k-dp-btn').focus({ preventScroll: true })
		}
	})

	// คลิกนอกแผง = เสร็จ (บันทึกค่าที่เลือกไว้)
	document.addEventListener('pointerdown', function (e) {
		if (!open) return
		if (open.el.contains(e.target) || open.wrap.contains(e.target)) return
		close(true)
	}, true)

	// <label for> ของช่องเดิม → โฟกัสไปที่ปุ่ม
	document.addEventListener('focusin', function (e) {
		if (!e.target.classList || !e.target.classList.contains('k-dp-input')) return
		var wrap = e.target.closest('.k-dp')
		var btn = wrap && wrap.querySelector('.k-dp-btn')
		if (btn) btn.focus({ preventScroll: true })
	})

	// ช่องที่ required แต่ยังไม่ได้เลือก: บอกที่ช่องเอง (ช่องเดิมถูกซ่อน ข้อความของเบราว์เซอร์จะชี้ผิดที่)
	document.addEventListener('invalid', function (e) {
		var input = e.target
		if (!input.classList || !input.classList.contains('k-dp-input')) return
		e.preventDefault()
		var wrap = input.closest('.k-dp')
		setInvalid(wrap, true)
		if (input.form && input.form.querySelector(':invalid') === input) {
			wrap.scrollIntoView({ block: 'center' })
			var btn = wrap.querySelector('.k-dp-btn')
			if (btn) btn.focus({ preventScroll: true })
		}
	}, true)

	window.addEventListener('resize', place)
	window.addEventListener('scroll', function (e) {
		if (open && !open.el.contains(e.target)) place()
	}, true)

	// form.reset() เปลี่ยนค่าโดยไม่ผ่าน setter → วาดป้ายใหม่หลัง reset
	document.addEventListener('reset', function () { setTimeout(enhanceAll, 0) }, true)

	function start() {
		enhanceAll()
		// ช่องใหม่ที่หน้าวาดเพิ่มทีหลัง · ช่องที่ถูกสั่ง disabled/readonly/required ทีหลัง
		var queued = false
		new MutationObserver(function () {
			if (queued) return
			queued = true
			requestAnimationFrame(function () {
				queued = false
				enhanceAll()
				if (open && !document.body.contains(open.wrap)) close(false)
			})
		}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'readonly', 'required'] })
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()

	window.KDatePicker = { refresh: enhanceAll }
})()
