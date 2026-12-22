// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 talhardac0
import AppKit
import WebKit
import IOKit.ps

// DeskDune: sahneyi masaüstü simgelerinin arkasında çalıştırır.
// Duvar kâğıdına dokunmaz; uygulama kapanınca masaüstü eski haliyle görünür.

let ayar = UserDefaults.standard
let isiklar = [("safak", "Şafak"), ("altin", "Altın Saat"), ("alaca", "Alacakaranlık"), ("gece", "Gece")]

/// Çağırma aletinin üstünde duran görünmez tutamak. Tıklamaları Finder'dan önce yakalar.
final class Tutamak: NSView {
    var olay: ((String, NSPoint) -> Void)?
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    private func yer(_ e: NSEvent) -> NSPoint { window!.convertPoint(toScreen: e.locationInWindow) }
    override func mouseDown(with event: NSEvent) { NSCursor.closedHand.set(); olay?("tut", yer(event)) }
    override func mouseDragged(with event: NSEvent) { olay?("cek", yer(event)) }
    override func mouseUp(with event: NSEvent) { NSCursor.arrow.set(); olay?("birak", yer(event)) }
    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: .zero, options: [.cursorUpdate, .activeAlways, .inVisibleRect], owner: self))
    }
    override func cursorUpdate(with event: NSEvent) { NSCursor.openHand.set() }
    override func isAccessibilityElement() -> Bool { true }
    override func accessibilityRole() -> NSAccessibility.Role? { .button }
    override func accessibilityLabel() -> String? { "Çağırma aleti" }
}

final class Uygulama: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSMenuDelegate {
    var pencere: NSWindow!
    var web: WKWebView!
    var panel: NSPanel!
    let tutamak = Tutamak()
    var simge: NSStatusItem!
    var zaman: Timer?
    var elleDur = false, kilitli = false, uyuyor = false, ortulu = false, pilAz = false
    var guc = 0 // sayfaya bildirilen: 0 prizde, 1 pilde, 2 pil az
    var durdu = false, hazir = false, tutuluyor = false
    var katman: [Int: Int] = [:]
    var iceride = false
    var sonYer = NSEvent.mouseLocation
    var fareZaman: Timer?
    var kopma = 0
    var sifirla: DispatchWorkItem?

    // MARK: açılış

    func applicationDidFinishLaunching(_ n: Notification) {
        ayar.register(defaults: ["isik": "altin", "alet": true])
        simgeKur()
        pencereKur()
        durumKur()
        yukle()
    }

    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows v: Bool) -> Bool {
        simge.button?.performClick(nil)
        return false
    }

    var ekran: NSScreen { NSScreen.screens.first ?? NSScreen.main! }

    func pencereKur() {
        let f = ekran.frame
        pencere = NSWindow(contentRect: f, styleMask: .borderless, backing: .buffered, defer: false)
        pencere.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)))
        pencere.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        pencere.ignoresMouseEvents = true
        pencere.isReleasedWhenClosed = false
        pencere.hasShadow = false
        pencere.canHide = false
        pencere.backgroundColor = NSColor(red: 0.66, green: 0.57, blue: 0.47, alpha: 1)
        pencere.alphaValue = 0
        pencere.setFrame(f, display: false)

        panel = NSPanel(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
        panel.collectionBehavior = pencere.collectionBehavior
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.canHide = false
        panel.hidesOnDeactivate = false
        panel.isReleasedWhenClosed = false
        panel.ignoresMouseEvents = false
        panel.contentView = tutamak
        tutamak.olay = { [weak self] ad, p in
            guard let self else { return }
            self.tutuluyor = ad != "birak"
            let q = self.sayfa(p)
            self.js("\(ad)(\(q.x),\(q.y))")
        }
        NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { [weak self] _ in
            self?.yerlestir()
        }
    }

    func yerlestir() {
        pencere.setFrame(ekran.frame, display: true)
        let k = kenarlar()
        js("kenar(\(k.0),\(k.1))")
        durumBak()
    }

    /// Dock'un kapladığı alt ve sağ boşluk: alet ve yazılar arkasında kalmasın.
    func kenarlar() -> (Int, Int) {
        let f = ekran.frame, v = ekran.visibleFrame
        return (Int(v.minY - f.minY), Int(f.maxX - v.maxX))
    }

    func yukle() {
        web?.configuration.userContentController.removeScriptMessageHandler(forName: "kum")
        web?.removeFromSuperview()
        hazir = false
        panel.orderOut(nil)
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .nonPersistent()
        c.userContentController.add(self, name: "kum")
        let k = kenarlar()
        c.userContentController.addUserScript(WKUserScript(source: """
        window.KUMAPP={isikAdi:'\(isikAdi)',alet:\(ayar.bool(forKey: "alet")),alt:\(k.0),sag:\(k.1)};
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: pencere.contentView!.bounds, configuration: c)
        web.autoresizingMask = [.width, .height]
        web.navigationDelegate = self
        pencere.contentView!.addSubview(web)
        pencere.orderFrontRegardless()
        let u = Bundle.main.url(forResource: "sahne", withExtension: "html")!
        web.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
    }

    var isikAdi: String {
        let a = ayar.string(forKey: "isik") ?? "altin"
        return isiklar.contains { $0.0 == a } ? a : "altin"
    }

    func js(_ s: String) {
        guard hazir else { return }
        web.evaluateJavaScript("KUMAPP.\(s);0")
    }

    func sor(_ s: String, _ f: @escaping (Int) -> Void) {
        guard hazir else { return f(0) }
        web.evaluateJavaScript("KUMAPP.\(s)") { r, _ in f(r as? Int ?? 0) }
    }

    // MARK: sayfadan gelenler

    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: Any] else { return }
        if d["hazir"] != nil {
            hazir = true
            durdu = false
            guc = 0
            fareIzle(true)
            durumBak()
            NSAnimationContext.runAnimationGroup { $0.duration = 1.6; pencere.animator().alphaValue = 1 }
        }
        if let a = d["alet"] as? [Double], !tutuluyor {
            if a.count == 4 {
                let f = pencere.frame
                panel.setFrame(NSRect(x: f.minX + a[0], y: f.maxY - a[1] - a[3], width: a[2], height: a[3]), display: true)
                panel.orderFrontRegardless()
            } else { panel.orderOut(nil) }
        }
        if d["koptu"] != nil { yenidenDene() }
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { yenidenDene() }

    /// Ekran kartı bağlantısı koparsa sahneyi baştan kurar; üst üste koparsa 10 dakika ara verir.
    func yenidenDene() {
        kopma += 1
        pencere.alphaValue = 0
        hazir = false
        panel.orderOut(nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + (kopma <= 3 ? 2 : 600)) { [weak self] in self?.yukle() }
        sifirla?.cancel()
        let i = DispatchWorkItem { [weak self] in self?.kopma = 0 }
        sifirla = i
        DispatchQueue.main.asyncAfter(deadline: .now() + 599, execute: i)
    }

    // MARK: fare

    func sayfa(_ p: NSPoint) -> NSPoint { NSPoint(x: p.x - pencere.frame.minX, y: pencere.frame.maxY - p.y) }

    /// İmlecin konumunu okur; özel izin gerekmez. Sahne dururken okuma da durur.
    func fareIzle(_ v: Bool) {
        fareZaman?.invalidate()
        fareZaman = nil
        guard v else { return }
        let z = Timer(timeInterval: 1.0 / 60, repeats: true) { [weak self] _ in
            guard let self else { return }
            let p = NSEvent.mouseLocation
            if p != self.sonYer { self.sonYer = p; self.gez(p) }
        }
        z.tolerance = 0.004
        RunLoop.main.add(z, forMode: .common)
        fareZaman = z
    }

    func gez(_ p: NSPoint) {
        guard hazir, !durdu, !tutuluyor else { return }
        if pencere.frame.contains(p), masaustuMu(p) {
            iceride = true
            let q = sayfa(p)
            js("gez(\(q.x),\(q.y))")
        } else if iceride {
            iceride = false
            js("cik()")
        }
    }

    /// İmlecin altındaki en üst pencere masaüstü mü? Başka pencerenin üstündeyken kum kıpırdamaz.
    func masaustuMu(_ p: NSPoint) -> Bool {
        let no = NSWindow.windowNumber(at: p, belowWindowWithWindowNumber: 0)
        if no <= 0 { return true }
        if no == panel.windowNumber { return false }
        if katman[no] == nil {
            if katman.count > 300 { katman.removeAll() }
            let b = CGWindowListCopyWindowInfo(.optionIncludingWindow, CGWindowID(no)) as? [[String: Any]]
            katman[no] = b?.first?[kCGWindowLayer as String] as? Int ?? 0
        }
        return katman[no]! <= Int(CGWindowLevelForKey(.desktopIconWindow))
    }

    // MARK: duraklatma ve güç

    func durumKur() {
        let w = NSWorkspace.shared.notificationCenter
        func dinle(_ m: NotificationCenter, _ n: Notification.Name, _ f: @escaping () -> Void) {
            m.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in f(); self?.durumBak() }
        }
        dinle(w, NSWorkspace.screensDidSleepNotification) { [weak self] in self?.uyuyor = true }
        dinle(w, NSWorkspace.screensDidWakeNotification) { [weak self] in self?.uyuyor = false }
        dinle(w, NSWorkspace.activeSpaceDidChangeNotification) {}
        dinle(w, NSWorkspace.didActivateApplicationNotification) {}
        dinle(w, NSWorkspace.didHideApplicationNotification) {}
        dinle(.default, .NSProcessInfoPowerStateDidChange) {}
        NotificationCenter.default.addObserver(forName: NSWindow.didChangeOcclusionStateNotification, object: pencere, queue: .main) { [weak self] _ in self?.durumBak() }
        let d = DistributedNotificationCenter.default()
        dinle(d, Notification.Name("com.apple.screenIsLocked")) { [weak self] in self?.kilitli = true }
        dinle(d, Notification.Name("com.apple.screenIsUnlocked")) { [weak self] in self?.kilitli = false }
        zaman = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: true) { [weak self] _ in self?.durumBak() }
        zaman?.tolerance = 0.5
    }

    func durumBak() {
        ortulu = ortuOrani() >= 0.94
        pilAz = pilDusuk()
        let g = pilAz ? 2 : pilde() ? 1 : 0
        let d = elleDur || kilitli || uyuyor || ortulu
        if g != guc, hazir {
            guc = g
            js("tasarruf(\(g))")
        }
        if d != durdu, hazir {
            durdu = d
            js("duraklat(\(d))")
            fareIzle(!d)
        }
        simge.button?.appearsDisabled = d && !ortulu
    }

    /// Masaüstünün pencerelerle kaplı oranı (yalnız pencere konumları okunur, içerik değil).
    func ortuOrani() -> Double {
        guard let l = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return 0 }
        let h = ekran.frame.maxY
        var r: [CGRect] = []
        for w in l {
            guard let k = w[kCGWindowLayer as String] as? Int, k >= 0, k < Int(CGWindowLevelForKey(.dockWindow)),
                  (w[kCGWindowAlpha as String] as? Double ?? 0) > 0.95,
                  let b = w[kCGWindowBounds as String] as? NSDictionary, let c = CGRect(dictionaryRepresentation: b) else { continue }
            r.append(c)
        }
        let v = ekran.visibleFrame
        var n = 0
        for i in 0..<20 { for j in 0..<12 {
            let p = CGPoint(x: v.minX + v.width * (Double(i) + 0.5) / 20, y: h - (v.minY + v.height * (Double(j) + 0.5) / 12))
            if r.contains(where: { $0.contains(p) }) { n += 1 }
        } }
        return Double(n) / 240
    }

    func pilde() -> Bool {
        guard let b = IOPSCopyPowerSourcesInfo()?.takeRetainedValue() else { return false }
        return IOPSGetProvidingPowerSourceType(b)?.takeUnretainedValue() as String? == kIOPMBatteryPowerKey
    }

    /// Düşük Güç Modu açıksa ya da pilde %20 ve altındaysa.
    func pilDusuk() -> Bool {
        if ProcessInfo.processInfo.isLowPowerModeEnabled { return true }
        guard let b = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(),
              let l = IOPSCopyPowerSourcesList(b)?.takeRetainedValue() as? [CFTypeRef] else { return false }
        for s in l {
            guard let d = IOPSGetPowerSourceDescription(b, s)?.takeUnretainedValue() as? [String: Any] else { continue }
            if d[kIOPSPowerSourceStateKey] as? String == kIOPSBatteryPowerValue,
               let y = d[kIOPSCurrentCapacityKey] as? Int, y <= 20 { return true }
        }
        return false
    }

    // MARK: menü

    func simgeKur() {
        simge = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        let g = NSImage(size: NSSize(width: 18, height: 18), flipped: false) { _ in
            NSColor.black.setFill(); NSColor.black.setStroke()
            NSBezierPath(ovalIn: NSRect(x: 10.8, y: 10.6, width: 4.6, height: 4.6)).fill()
            let t = NSBezierPath()
            t.move(to: NSPoint(x: 1, y: 3)); t.curve(to: NSPoint(x: 8.2, y: 9.6), controlPoint1: NSPoint(x: 4, y: 4), controlPoint2: NSPoint(x: 6.2, y: 8.6))
            t.curve(to: NSPoint(x: 17, y: 3), controlPoint1: NSPoint(x: 9.2, y: 6.2), controlPoint2: NSPoint(x: 13, y: 3.6)); t.close(); t.fill()
            return true
        }
        g.isTemplate = true
        simge.button?.image = g
        simge.button?.setAccessibilityLabel("DeskDune")
        let m = NSMenu()
        m.delegate = self
        m.autoenablesItems = false
        simge.menu = m
    }

    func menuNeedsUpdate(_ m: NSMenu) {
        durumBak()
        m.removeAllItems()
        func ekle(_ a: String, _ s: Selector?, _ t: NSMenu? = nil, acik: Bool = true, isaret: Bool = false, no: Int = 0) {
            let i = NSMenuItem(title: a, action: s, keyEquivalent: "")
            i.target = self; i.isEnabled = acik; i.state = isaret ? .on : .off; i.tag = no
            (t ?? m).addItem(i)
        }
        let calisiyor = hazir && !elleDur
        if !hazir { ekle(kopma > 3 ? "Sahne açılamadı" : "Kumullar oluşturuluyor…", nil, acik: false); m.addItem(.separator()) }
        else if pilAz { ekle("Pil az: sahne daha az kareyle çalışıyor", nil, acik: false); m.addItem(.separator()) }
        ekle("Solucanı Çağır", #selector(cagir), acik: calisiyor)
        ekle("Fremen'i Geçir", #selector(gecir), acik: calisiyor)
        m.addItem(.separator())
        let i = NSMenu()
        for (n, x) in isiklar.enumerated() { ekle(x.1, #selector(isikSec), i, isaret: x.0 == isikAdi, no: n) }
        let o = NSMenuItem(title: "Işık", action: nil, keyEquivalent: ""); o.submenu = i; m.addItem(o)
        ekle("Çağırma Aletini Göster", #selector(aletSec), isaret: ayar.bool(forKey: "alet"))
        m.addItem(.separator())
        ekle(elleDur ? "Sürdür" : "Duraklat", #selector(durSec))
        ekle("DeskDune'dan Çık", #selector(kapat))
    }

    @objc func cagir() { js("cagir()") }
    @objc func gecir() { js("gecir()") }
    @objc func isikSec(_ i: NSMenuItem) { ayar.set(isiklar[i.tag].0, forKey: "isik"); js("isik('\(isiklar[i.tag].0)')") }
    @objc func aletSec() { let v = !ayar.bool(forKey: "alet"); ayar.set(v, forKey: "alet"); js("aletGoster(\(v))") }
    @objc func durSec() { elleDur.toggle(); durumBak() }
    @objc func kapat() { NSApp.terminate(nil) }
}

let uyg = NSApplication.shared
uyg.setActivationPolicy(.accessory)
let temsilci = Uygulama()
uyg.delegate = temsilci
uyg.run()
