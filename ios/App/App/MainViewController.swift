import UIKit
import Capacitor

/// The app's bridge view controller, which exists to register PrinterPlugin.
///
/// Capacitor discovers plugins that ship as Swift packages — the biometric one
/// is found without any help. It does not discover a plugin defined in the app
/// target itself: nothing scans this binary for CAPBridgedPlugin conformers.
/// PrinterPlugin compiled, shipped, and was simply never known to the bridge,
/// so calls to it came back "'Printer' plugin is not implemented on ios".
///
/// capacitorDidLoad() is the supported hook, and it runs before the web view
/// loads, so the plugin is in place before any JavaScript can call it.
class MainViewController: CAPBridgeViewController {
  override func capacitorDidLoad() {
    bridge?.registerPluginInstance(PrinterPlugin())
  }
}
