import Capacitor
import CoreMotion
import UIKit

/// Acelerómetro para mover la jaula. iOS no pide permiso para leerlo desde una app.
@objc(JaulaPlugin)
public class JaulaPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "JaulaPlugin"
    public let jsName = "Jaula"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let motion = CMMotionManager()
    private var wanted = false

    override public func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(pauseSensor), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(resumeSensor), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.wanted = self.motion.isAccelerometerAvailable
            self.resumeSensor()
            call.resolve(["ok": self.wanted])
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.wanted = false
            self.pauseSensor()
            call.resolve()
        }
    }

    @objc private func pauseSensor() {
        motion.stopAccelerometerUpdates()
    }

    @objc private func resumeSensor() {
        guard wanted, !motion.isAccelerometerActive else { return }
        motion.accelerometerUpdateInterval = 0.02
        motion.startAccelerometerUpdates(to: .main) { [weak self] data, _ in
            guard let self = self, let a = data?.acceleration else { return }
            // iOS ya entrega el vector de gravedad, medido en «g»
            self.notifyListeners("tilt", data: [
                "x": a.x * 9.80665,
                "y": a.y * 9.80665,
                "z": a.z * 9.80665,
                "r": self.screenTurn()
            ])
        }
    }

    private func screenTurn() -> Int {
        switch bridge?.viewController?.view.window?.windowScene?.interfaceOrientation {
        case .landscapeRight: return 90
        case .landscapeLeft: return 270
        case .portraitUpsideDown: return 180
        default: return 0
        }
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }
}
