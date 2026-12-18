import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()  // our subclass registers the Drop plugin
        window?.makeKeyAndVisible()

        PNLink.handle(connectionOptions.urlContexts.first?.url)
        PNLink.spotlight(connectionOptions.userActivities.first)
        PNLink.web(connectionOptions.userActivities.first)
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        PNLink.handle(URLContexts.first?.url)
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        PNLink.spotlight(userActivity)
        PNLink.web(userActivity)
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
