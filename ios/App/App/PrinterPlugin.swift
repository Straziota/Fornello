import Foundation
import Capacitor
import WebKit
import UIKit

/// Printing, for the app.
///
/// WKWebView does not implement `window.print()`. It is not blocked and it does
/// not throw — the function simply is not there, so every Print button in the
/// app landed and did nothing at all. Mobile Safari does implement it, which is
/// why printing worked on the website throughout and only ever failed in the
/// app.
///
/// The HTML is rendered into an offscreen WKWebView and printed through that
/// view's own print formatter, rather than handed to
/// UIMarkupTextPrintFormatter. The formatter uses a reduced HTML renderer that
/// does not lay out flexbox, and the recipe sheets use `display:flex` for every
/// ingredient and instruction row — they would have printed as a single
/// run-together column. A real web view lays the page out exactly as the screen
/// does, honours the `@media print` rules already in the stylesheet, and
/// paginates properly.
@objc(PrinterPlugin)
public class PrinterPlugin: CAPPlugin, CAPBridgedPlugin {
  public let identifier = "PrinterPlugin"
  public let jsName = "Printer"
  public let pluginMethods: [CAPPluginMethod] = [
    CAPPluginMethod(name: "printHTML", returnType: CAPPluginReturnPromise)
  ]

  /// Held for the lifetime of the print job. A WKWebView that goes out of scope
  /// stops loading, and the print sheet would come up blank.
  private var printView: WKWebView?
  private var loadDelegate: LoadDelegate?
  private var jobStartedAt: Date?
  private var jobToken: UUID?
  /// Set once the sheet is actually up, so the watchdog below does not cancel
  /// a job just because someone is taking their time choosing a printer.
  private var jobPresented = false

  /// A job that never reaches the print sheet must not hold the slot forever.
  ///
  /// It already did once: a bad baseURL meant loadHTMLString never committed,
  /// didFinish never fired, and every print afterwards was refused with
  /// "A print is already in progress" until the app was restarted. One stuck
  /// job should cost one print, not all of them.
  private static let jobTimeout: TimeInterval = 30

  private func endJob() {
    printView = nil
    loadDelegate = nil
    jobStartedAt = nil
    jobToken = nil
    jobPresented = false
  }

  @objc func printHTML(_ call: CAPPluginCall) {
    let html = call.getString("html") ?? ""
    let title = call.getString("title") ?? "Fornello"

    guard !html.isEmpty else {
      call.reject("No HTML to print")
      return
    }

    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }

      // One print job at a time — but only while one is genuinely running.
      //
      // The slots are single, and UIPrintInteractionController.shared is a
      // singleton besides. A second tap used to overwrite both, and then the
      // first job's completion handler fired and released the *second* job's
      // web view while its sheet was still up. So concurrent jobs are refused.
      //
      // A job past the timeout is treated as dead and replaced, rather than
      // blocking every print for the rest of the session.
      if self.printView != nil {
        let age = Date().timeIntervalSince(self.jobStartedAt ?? .distantPast)
        if age < Self.jobTimeout {
          call.reject("A print is already in progress")
          return
        }
        self.endJob()
      }
      self.jobStartedAt = Date()
      self.jobPresented = false
      let token = UUID()
      self.jobToken = token

      // If the page never finishes laying out, say so rather than leaving the
      // caller's promise pending forever with no sheet and no error.
      DispatchQueue.main.asyncAfter(deadline: .now() + Self.jobTimeout) { [weak self] in
        guard let self = self, self.jobToken == token, !self.jobPresented else { return }
        self.endJob()
        call.reject("Timed out preparing the page for printing")
      }

      // Sized to roughly US Letter at 72dpi so the layout the web view computes
      // is close to the printed one; the print formatter rescales from here.
      let web = WKWebView(frame: CGRect(x: 0, y: 0, width: 612, height: 792))
      web.isHidden = true
      self.printView = web

      let delegate = LoadDelegate { [weak self] in
        guard let self = self, let web = self.printView else { return }

        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general
        info.jobName = title

        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printFormatter = web.viewPrintFormatter()

        self.jobPresented = true
        controller.present(animated: true) { _, completed, error in
          // Release the web view only once the sheet is gone; tearing it down
          // while the sheet is open prints an empty page.
          self.endJob()
          if let error = error {
            call.reject("Print failed: \(error.localizedDescription)")
          } else {
            call.resolve(["completed": completed])
          }
        }
      }

      self.loadDelegate = delegate
      web.navigationDelegate = delegate
      web.loadHTMLString(html, baseURL: nil)
    }
  }

  // printCurrentView was removed.
  //
  // It printed the live web view via viewPrintFormatter(), which on an attached
  // WKWebView produces zero pages: present() came back completed:false with no
  // error, so no sheet appeared and nothing was reported — a Print button that
  // did nothing and said nothing. Pages are snapshotted in JavaScript and sent
  // through printHTML above, which renders offscreen and does work.
}

/// Fires once the HTML has finished laying out. Printing before this point
/// produces a blank sheet.
private class LoadDelegate: NSObject, WKNavigationDelegate {
  private let onReady: () -> Void
  private var fired = false

  init(onReady: @escaping () -> Void) {
    self.onReady = onReady
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard !fired else { return }
    fired = true
    // A beat for web fonts and images to settle before the snapshot.
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
      self?.onReady()
    }
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    guard !fired else { return }
    fired = true
    onReady()
  }

}
