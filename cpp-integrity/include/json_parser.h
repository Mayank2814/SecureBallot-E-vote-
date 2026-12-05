#ifndef SECUREBALLOT_JSON_PARSER_H
#define SECUREBALLOT_JSON_PARSER_H

#include <cstdint>
#include <map>
#include <string>
#include <vector>

namespace secureballot {

struct JsonValue {
  enum Type {
    TYPE_NULL,
    TYPE_BOOL,
    TYPE_INT,
    TYPE_DOUBLE,
    TYPE_STRING,
    TYPE_ARRAY,
    TYPE_OBJECT
  };

  Type type;
  bool boolVal;
  int64_t intVal;
  double doubleVal;
  std::string strVal;
  std::vector<JsonValue> arrayVal;
  std::map<std::string, JsonValue> objectVal;

  JsonValue() : type(TYPE_NULL), boolVal(false), intVal(0), doubleVal(0.0) {}

  bool isObject() const { return type == TYPE_OBJECT; }
  bool isArray() const { return type == TYPE_ARRAY; }
  bool isString() const { return type == TYPE_STRING; }
  bool isInt() const { return type == TYPE_INT; }

  const JsonValue* get(const std::string& key) const {
    if (type != TYPE_OBJECT) return nullptr;
    std::map<std::string, JsonValue>::const_iterator it = objectVal.find(key);
    if (it == objectVal.end()) return nullptr;
    return &(it->second);
  }
};

/**
 * Parses a UTF-8 JSON string into JsonValue. Throws std::runtime_error on syntax errors.
 */
JsonValue parseJson(const std::string& input);

} // namespace secureballot

#endif

