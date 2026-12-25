import ExpoModulesCore

public class CloudAccessModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CloudAccess")

    AsyncFunction("getICloudAccount") { () -> String? in
      guard let token = FileManager.default.ubiquityIdentityToken else {
        return nil
      }
      return try NSKeyedArchiver.archivedData(withRootObject: token, requiringSecureCoding: false)
        .base64EncodedString()
    }

    AsyncFunction("isICloudAccount") { (account: String) -> Bool in
      guard let token = FileManager.default.ubiquityIdentityToken, let data = Data(base64Encoded: account) else {
        return false
      }
      let reader = try NSKeyedUnarchiver(forReadingFrom: data)
      reader.requiresSecureCoding = false
      // Apple promises only that equal accounts compare as equal, not that their bytes are the same.
      return token.isEqual(reader.decodeObject(forKey: NSKeyedArchiveRootObjectKey))
    }

    AsyncFunction("getICloudUploads") { () -> [String: Any] in
      guard let folder = FileManager.default.url(forUbiquityContainerIdentifier: nil) else {
        return ["waiting": 0, "full": false]
      }
      let keys: Set<URLResourceKey> = [
        .isRegularFileKey, .ubiquitousItemIsUploadedKey, .ubiquitousItemUploadingErrorKey
      ]
      let files = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: Array(keys))
      var waiting = 0
      var full = false
      for file in files {
        guard let values = try? file.resourceValues(forKeys: keys), values.isRegularFile == true else {
          continue
        }
        if values.ubiquitousItemIsUploaded == false {
          waiting += 1
        }
        if values.ubiquitousItemUploadingError?.code == NSUbiquitousFileNotUploadedDueToQuotaError {
          full = true
        }
      }
      return ["waiting": waiting, "full": full]
    }
  }
}
